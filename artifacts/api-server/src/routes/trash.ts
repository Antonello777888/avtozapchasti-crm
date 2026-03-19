import { Router } from "express";
import { db } from "@workspace/db";
import {
  trashItemsTable, clientsTable, suppliersTable, productsTable,
  supplierOrdersTable, supplierOrderItemsTable, customerOrdersTable,
  customerOrderItemsTable, receiptsTable, stockMovementsTable,
  stockLevelsTable, receiptItemsTable,
} from "@workspace/db/schema";
import { eq, lt, desc, and, isNull } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

// ── List trash items ──────────────────────────────────────────────
router.get("/trash", requireAuth, async (req, res) => {
  const { type } = req.query as Record<string, string>;
  try {
    await db.delete(trashItemsTable).where(lt(trashItemsTable.expiresAt, new Date()));
    const conds: any[] = [];
    if (type) conds.push(eq(trashItemsTable.entityType, type));
    const items = await db
      .select()
      .from(trashItemsTable)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(trashItemsTable.deletedAt));
    res.json(items);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Restore a trash item ──────────────────────────────────────────────
router.post("/trash/:id/restore", requireAuth, requireRole("admin"), async (req, res) => {
  const trashId = parseInt(req.params.id);
  try {
    const [trashItem] = await db.select().from(trashItemsTable).where(eq(trashItemsTable.id, trashId));
    if (!trashItem) return res.status(404).json({ error: "Элемент корзины не найден" });

    const { entityType, entityId, entityData } = trashItem;

    switch (entityType) {
      case "client":
        await db.update(clientsTable).set({ deletedAt: null }).where(eq(clientsTable.id, entityId));
        break;

      case "supplier":
        await db.update(suppliersTable).set({ deletedAt: null }).where(eq(suppliersTable.id, entityId));
        break;

      case "product":
        await db.update(productsTable).set({ deletedAt: null, updatedAt: new Date() }).where(eq(productsTable.id, entityId));
        break;

      case "supplier_order": {
        await db.update(supplierOrdersTable).set({ deletedAt: null, updatedAt: new Date() }).where(eq(supplierOrdersTable.id, entityId));
        const savedItems = (entityData as any)?.items ?? [];
        if (savedItems.length > 0) {
          const existing = await db.select({ id: supplierOrderItemsTable.id })
            .from(supplierOrderItemsTable)
            .where(eq(supplierOrderItemsTable.supplierOrderId, entityId));
          if (existing.length === 0) {
            await db.insert(supplierOrderItemsTable).values(savedItems.map((it: any) => ({
              supplierOrderId: entityId,
              productId: it.productId || null,
              nameSnapshot: it.nameSnapshot,
              articleSnapshot: it.articleSnapshot || null,
              quantity: String(it.quantity || 1),
              costPrice: String(it.costPrice || 0),
              total: String(it.total || 0),
              orderItemId: it.orderItemId || null,
            })));
          }
        }
        break;
      }

      case "order": {
        await db.update(customerOrdersTable).set({ deletedAt: null }).where(eq(customerOrdersTable.id, entityId));
        const savedItems = (entityData as any)?.items ?? [];
        if (savedItems.length > 0) {
          const existingItems = await db.select({ id: customerOrderItemsTable.id })
            .from(customerOrderItemsTable)
            .where(eq(customerOrderItemsTable.orderId, entityId));
          if (existingItems.length === 0) {
            await db.insert(customerOrderItemsTable).values(savedItems.map((it: any) => ({
              orderId: entityId,
              productId: it.productId || null,
              nameSnapshot: it.nameSnapshot,
              articleSnapshot: it.articleSnapshot || null,
              brandSnapshot: it.brandSnapshot || null,
              quantity: String(it.quantity || 1),
              retailPrice: String(it.retailPrice || 0),
              costPrice: it.costPrice ? String(it.costPrice) : null,
              notes: it.notes || null,
              status: it.status || "pending",
              warehouseId: it.warehouseId || null,
            })));
          }
        }
        break;
      }

      case "receipt": {
        await db.update(receiptsTable).set({ deletedAt: null }).where(eq(receiptsTable.id, entityId));
        const savedItems = (entityData as any)?.items ?? [];
        if (savedItems.length > 0) {
          const existingItems = await db.select({ id: receiptItemsTable.id })
            .from(receiptItemsTable)
            .where(eq(receiptItemsTable.receiptId, entityId));
          if (existingItems.length === 0) {
            await db.insert(receiptItemsTable).values(savedItems.map((it: any) => ({
              receiptId: entityId,
              productId: it.productId || null,
              nameSnapshot: it.nameSnapshot,
              articleSnapshot: it.articleSnapshot || null,
              quantity: String(it.quantity || 0),
              costPrice: String(it.costPrice || 0),
              total: String(it.total || 0),
              orderItemId: it.orderItemId || null,
            })));
          }
          const receipt = await db.select().from(receiptsTable).where(eq(receiptsTable.id, entityId));
          if (receipt[0]?.status === "posted") {
            for (const it of savedItems) {
              if (!it.productId || !receipt[0].warehouseId) continue;
              const qty = Number(it.quantity || 0);
              if (qty <= 0) continue;
              const [level] = await db.select().from(stockLevelsTable)
                .where(and(eq(stockLevelsTable.productId, it.productId), eq(stockLevelsTable.warehouseId, receipt[0].warehouseId)));
              if (level) {
                await db.update(stockLevelsTable)
                  .set({ quantity: String(Number(level.quantity) + qty) })
                  .where(and(eq(stockLevelsTable.productId, it.productId), eq(stockLevelsTable.warehouseId, receipt[0].warehouseId)));
              } else {
                await db.insert(stockLevelsTable).values({
                  productId: it.productId, warehouseId: receipt[0].warehouseId, quantity: String(qty), reserved: "0",
                });
              }
            }
          }
        }
        break;
      }

      case "writeoff": {
        const mov = entityData as any;
        if (mov && mov.productId && mov.warehouseId) {
          const qty = Number(mov.quantity || 0);
          const [level] = await db.select().from(stockLevelsTable)
            .where(and(eq(stockLevelsTable.productId, mov.productId), eq(stockLevelsTable.warehouseId, mov.warehouseId)));
          const before = Number(level?.quantity || 0);
          if (before < qty) return res.status(400).json({ error: `Недостаточно товара на складе для восстановления списания (нужно ${qty}, доступно ${before})` });
          const after = before - qty;
          await db.insert(stockMovementsTable).values({
            productId: mov.productId, warehouseId: mov.warehouseId,
            type: "write_off" as any,
            quantity: String(qty), quantityBefore: String(before), quantityAfter: String(after),
            documentType: "writeoff",
            notes: mov.notes || "Восстановленное списание",
            createdBy: mov.createdBy || null,
          });
          if (level) {
            await db.update(stockLevelsTable).set({ quantity: String(after) })
              .where(and(eq(stockLevelsTable.productId, mov.productId), eq(stockLevelsTable.warehouseId, mov.warehouseId)));
          }
        }
        break;
      }

      default:
        return res.status(400).json({ error: `Тип "${entityType}" не поддерживает восстановление` });
    }

    await db.delete(trashItemsTable).where(eq(trashItemsTable.id, trashId));
    res.json({ success: true, entityType, entityId });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Clear all trash ──────────────────────────────────────────────
router.delete("/trash", requireAuth, async (req, res) => {
  try {
    await db.delete(trashItemsTable);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Delete specific trash item ──────────────────────────────────────────────
router.delete("/trash/:id", requireAuth, async (req, res) => {
  try {
    await db.delete(trashItemsTable).where(eq(trashItemsTable.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
