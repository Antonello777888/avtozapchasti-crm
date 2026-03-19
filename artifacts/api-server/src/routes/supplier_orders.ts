import { Router } from "express";
import { db } from "@workspace/db";
import { supplierOrdersTable, supplierOrderItemsTable, suppliersTable, productsTable, trashItemsTable, customerOrderItemsTable } from "@workspace/db/schema";
import { eq, ilike, sql, and, isNull, desc, or } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

function nextNumber(prefix: string) {
  const now = new Date();
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, "0"), d = String(now.getDate()).padStart(2, "0");
  return `${prefix}-${y}${m}${d}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
}

router.get("/supplier-orders", requireAuth, async (req, res) => {
  const { search, status, supplierId, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const conds: any[] = [isNull(supplierOrdersTable.deletedAt)];
    if (status) conds.push(eq(supplierOrdersTable.status, status as any));
    if (supplierId) conds.push(eq(supplierOrdersTable.supplierId, parseInt(supplierId)));
    if (search) conds.push(ilike(supplierOrdersTable.number, `%${search}%`));
    const where = conds.length ? and(...conds) : undefined;
    const [total] = await db.select({ count: sql<number>`count(*)` }).from(supplierOrdersTable).where(where);
    const orders = await db.select({
      order: supplierOrdersTable,
      supplierName: suppliersTable.name,
    }).from(supplierOrdersTable)
      .leftJoin(suppliersTable, eq(supplierOrdersTable.supplierId, suppliersTable.id))
      .where(where)
      .orderBy(desc(supplierOrdersTable.createdAt))
      .limit(limitNum).offset(offset);
    res.json({
      data: orders.map(r => ({ ...r.order, supplierName: r.supplierName })),
      total: Number(total.count), page: pageNum, limit: limitNum,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/supplier-orders", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { supplierId, customerOrderId, comment, expectedDate, items = [] } = req.body;
  try {
    const number = nextNumber("ЗП");
    const totalCost = items.reduce((s: number, i: any) => s + Number(i.costPrice) * Number(i.quantity), 0);
    const [order] = await db.insert(supplierOrdersTable).values({
      number, supplierId, customerOrderId: customerOrderId || null,
      status: "draft", comment, expectedDate: expectedDate ? new Date(expectedDate) : null,
      totalCost: String(totalCost), createdBy: user.id,
    }).returning();
    if (items.length > 0) {
      await db.insert(supplierOrderItemsTable).values(items.map((it: any) => ({
        supplierOrderId: order.id, productId: it.productId || null,
        nameSnapshot: it.nameSnapshot || it.name,
        articleSnapshot: it.articleSnapshot || it.article,
        quantity: String(it.quantity), costPrice: String(it.costPrice || 0),
        total: String(Number(it.costPrice || 0) * Number(it.quantity)),
        orderItemId: it.orderItemId || null,
      })));
      for (const it of items) {
        if (it.orderItemId && it.costPrice != null && Number(it.costPrice) > 0) {
          await db.update(customerOrderItemsTable)
            .set({ costPrice: String(it.costPrice), updatedAt: new Date() })
            .where(eq(customerOrderItemsTable.id, it.orderItemId));
        }
      }
    }
    res.status(201).json(await getOrderFull(order.id));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/supplier-orders/:id", requireAuth, async (req, res) => {
  try {
    const full = await getOrderFull(parseInt(req.params.id));
    if (!full) return res.status(404).json({ error: "Not found" });
    res.json(full);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/supplier-orders/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { status, comment, expectedDate, trackingNumber } = req.body;
  try {
    const [order] = await db.update(supplierOrdersTable)
      .set({ status, comment, expectedDate: expectedDate ? new Date(expectedDate) : null, trackingNumber, updatedAt: new Date() })
      .where(eq(supplierOrdersTable.id, id)).returning();
    res.json(order);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/supplier-orders/:id/receive", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [order] = await db.update(supplierOrdersTable)
      .set({ status: "received", receivedAt: new Date(), updatedAt: new Date() })
      .where(eq(supplierOrdersTable.id, id)).returning();
    res.json(order);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Supplier order linked documents ──────────────────────────────────────────────
router.get("/supplier-orders/:id/linked-documents", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const items = await db.select({
      id: supplierOrderItemsTable.id, nameSnapshot: supplierOrderItemsTable.nameSnapshot,
      articleSnapshot: supplierOrderItemsTable.articleSnapshot, quantity: supplierOrderItemsTable.quantity,
      costPrice: supplierOrderItemsTable.costPrice, total: supplierOrderItemsTable.total,
    }).from(supplierOrderItemsTable).where(eq(supplierOrderItemsTable.supplierOrderId, id));
    res.json({ items });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Supplier order items CRUD ──────────────────────────────────────────────
router.post("/supplier-orders/:id/items", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  const { productId, nameSnapshot, articleSnapshot, quantity, costPrice } = req.body;
  try {
    const total = String(Number(costPrice || 0) * Number(quantity || 1));
    const [item] = await db.insert(supplierOrderItemsTable).values({
      supplierOrderId: orderId, productId: productId || null,
      nameSnapshot, articleSnapshot: articleSnapshot || null,
      quantity: String(quantity), costPrice: String(costPrice || 0), total,
    }).returning();
    await recalcSupplierOrderTotal(orderId);
    res.status(201).json(item);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/supplier-orders/:id/items/:itemId", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  const itemId = parseInt(req.params.itemId);
  const { nameSnapshot, articleSnapshot, quantity, costPrice } = req.body;
  try {
    const total = String(Number(costPrice || 0) * Number(quantity || 1));
    const [item] = await db.update(supplierOrderItemsTable)
      .set({ nameSnapshot, articleSnapshot: articleSnapshot || null, quantity: String(quantity), costPrice: String(costPrice || 0), total })
      .where(eq(supplierOrderItemsTable.id, itemId)).returning();
    await recalcSupplierOrderTotal(orderId);
    res.json(item);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/supplier-orders/:id/items/:itemId", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  const itemId = parseInt(req.params.itemId);
  try {
    await db.delete(supplierOrderItemsTable).where(eq(supplierOrderItemsTable.id, itemId));
    await recalcSupplierOrderTotal(orderId);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

async function recalcSupplierOrderTotal(orderId: number) {
  const items = await db.select({ total: supplierOrderItemsTable.total })
    .from(supplierOrderItemsTable).where(eq(supplierOrderItemsTable.supplierOrderId, orderId));
  const totalCost = items.reduce((s, i) => s + Number(i.total || 0), 0);
  await db.update(supplierOrdersTable).set({ totalCost: String(totalCost), updatedAt: new Date() })
    .where(eq(supplierOrdersTable.id, orderId));
}

// ── Delete supplier order ──────────────────────────────────────────────
router.delete("/supplier-orders/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  try {
    const id = parseInt(req.params.id);
    const full = await getOrderFull(id);
    if (full) {
      await db.insert(trashItemsTable).values({
        entityType: "supplier_order",
        entityId: id,
        entityNumber: full.number || String(id),
        entityName: `Заказ пост. #${full.number || id}`,
        entityData: full as any,
        deletedBy: user?.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
    }
    await db.delete(supplierOrderItemsTable).where(eq(supplierOrderItemsTable.supplierOrderId, id));
    await db.update(supplierOrdersTable).set({ deletedAt: new Date() }).where(eq(supplierOrdersTable.id, id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

async function getOrderFull(id: number) {
  const [order] = await db.select({
    order: supplierOrdersTable,
    supplierName: suppliersTable.name,
    supplierPhone: suppliersTable.phone,
  }).from(supplierOrdersTable)
    .leftJoin(suppliersTable, eq(supplierOrdersTable.supplierId, suppliersTable.id))
    .where(eq(supplierOrdersTable.id, id));
  if (!order) return null;
  const items = await db.select({
    item: supplierOrderItemsTable, productName: productsTable.name, productArticle: productsTable.article,
  }).from(supplierOrderItemsTable)
    .leftJoin(productsTable, eq(supplierOrderItemsTable.productId, productsTable.id))
    .where(eq(supplierOrderItemsTable.supplierOrderId, id));
  return { ...order.order, supplierName: order.supplierName, supplierPhone: order.supplierPhone, items: items.map(r => ({ ...r.item, productName: r.productName, productArticle: r.productArticle })) };
}

export default router;
