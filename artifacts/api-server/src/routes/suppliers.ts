import { Router } from "express";
import { db } from "@workspace/db";
import { suppliersTable, trashItemsTable, supplierOrdersTable, receiptsTable } from "@workspace/db/schema";
import { eq, ilike, sql, and, or, isNull } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

router.get("/suppliers", requireAuth, async (req, res) => {
  const { search, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const conds: any[] = [isNull(suppliersTable.deletedAt)];
    if (search) conds.push(or(
      ilike(suppliersTable.name, `%${search}%`),
      ilike(suppliersTable.contactPerson, `%${search}%`),
    ));
    const where = and(...conds);
    const [total] = await db.select({ count: sql<number>`count(*)` }).from(suppliersTable).where(where);
    const suppliers = await db.select().from(suppliersTable).where(where)
      .orderBy(suppliersTable.name).limit(limitNum).offset(offset);
    res.json({ data: suppliers, total: Number(total.count), page: pageNum, limit: limitNum });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/suppliers", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { name, contactPerson, phone, email, website, terms, deliveryDays, inn, address } = req.body;
  try {
    const [supplier] = await db.insert(suppliersTable).values({
      name, contactPerson, phone, email, website, terms, deliveryDays, inn, address, createdBy: user.id,
    }).returning();
    res.status(201).json(supplier);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/suppliers/:id", requireAuth, async (req, res) => {
  try {
    const [supplier] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, parseInt(req.params.id)));
    if (!supplier) return res.status(404).json({ error: "Not found" });
    res.json(supplier);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/suppliers/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, contactPerson, phone, email, website, terms, deliveryDays, inn, address } = req.body;
  try {
    const [supplier] = await db.update(suppliersTable)
      .set({ name, contactPerson, phone, email, website, terms, deliveryDays, inn, address, updatedAt: new Date() })
      .where(eq(suppliersTable.id, id)).returning();
    res.json(supplier);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/suppliers/:id/linked-documents", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const supplierOrders = await db.select({ id: supplierOrdersTable.id, number: supplierOrdersTable.number, status: supplierOrdersTable.status, totalCost: supplierOrdersTable.totalCost, createdAt: supplierOrdersTable.createdAt })
      .from(supplierOrdersTable).where(and(eq(supplierOrdersTable.supplierId, id), isNull(supplierOrdersTable.deletedAt)));
    const receipts = await db.select({ id: receiptsTable.id, number: receiptsTable.number, status: receiptsTable.status, totalCost: receiptsTable.totalCost, createdAt: receiptsTable.createdAt })
      .from(receiptsTable).where(and(eq(receiptsTable.supplierId, id), isNull(receiptsTable.deletedAt)));
    res.json({ supplierOrders, receipts });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/suppliers/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  const cascade = req.query.cascade === "true";
  try {
    const id = parseInt(req.params.id);
    const [supplier] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, id));
    if (supplier) {
      await db.insert(trashItemsTable).values({
        entityType: "supplier",
        entityId: id,
        entityNumber: String(id),
        entityName: supplier.name || "Поставщик",
        entityData: supplier as any,
        deletedBy: user?.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
    }
    if (cascade) {
      await db.update(supplierOrdersTable).set({ deletedAt: new Date() })
        .where(and(eq(supplierOrdersTable.supplierId, id), isNull(supplierOrdersTable.deletedAt)));
      await db.update(receiptsTable).set({ deletedAt: new Date() })
        .where(and(eq(receiptsTable.supplierId, id), isNull(receiptsTable.deletedAt)));
    }
    await db.update(suppliersTable).set({ deletedAt: new Date() }).where(eq(suppliersTable.id, id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
