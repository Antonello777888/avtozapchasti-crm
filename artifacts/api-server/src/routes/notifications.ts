import { Router } from "express";
import { db } from "@workspace/db";
import { auditLogTable, deleteRequestsTable, clientsTable, suppliersTable, productsTable, supplierOrdersTable, trashItemsTable } from "@workspace/db/schema";
import { eq, desc, sql, and, isNull } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

// ── Audit log ──────────────────────────────────────────────
router.get("/audit", requireAuth, requireRole("admin"), async (req, res) => {
  const { page = "1", limit = "30" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const [total] = await db.select({ count: sql<number>`count(*)` }).from(auditLogTable);
    const logs = await db.select().from(auditLogTable)
      .orderBy(desc(auditLogTable.createdAt)).limit(limitNum).offset(offset);
    res.json({ data: logs, total: Number(total.count), page: pageNum, limit: limitNum });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Delete requests ──────────────────────────────────────────────
router.get("/delete-requests", requireAuth, async (req, res) => {
  try {
    const user = (req as any).currentUser;
    const { status } = req.query as Record<string, string>;
    const conds: any[] = [];
    if (user.role === "manager") conds.push(eq(deleteRequestsTable.requestedBy, user.id));
    if (status) conds.push(eq(deleteRequestsTable.status, status as any));
    const requests = await db.select().from(deleteRequestsTable)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(deleteRequestsTable.requestedAt));
    res.json(requests);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/delete-requests/count", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const [row] = await db.select({ count: sql<number>`count(*)` })
      .from(deleteRequestsTable)
      .where(eq(deleteRequestsTable.status, "pending"));
    res.json({ count: Number(row.count) });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/delete-requests", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { entityType, entityId, entityDescription, reason } = req.body;
  try {
    const [request] = await db.insert(deleteRequestsTable).values({
      entityType, entityId, entityDescription, reason, requestedBy: user.id, status: "pending",
    }).returning();
    res.status(201).json(request);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/delete-requests/:id/approve", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  const reqId = parseInt(req.params.id);
  try {
    const [request] = await db.select().from(deleteRequestsTable).where(eq(deleteRequestsTable.id, reqId));
    if (!request) return res.status(404).json({ error: "Запрос не найден" });
    if (request.status !== "pending") return res.status(400).json({ error: "Запрос уже обработан" });

    // Perform the actual soft-delete based on entity type
    await performSoftDelete(request.entityType, request.entityId, user.id, request.entityDescription || "");

    const [updated] = await db.update(deleteRequestsTable)
      .set({ status: "approved", reviewedBy: user.id, reviewedAt: new Date(), reviewNote: req.body.note || null })
      .where(eq(deleteRequestsTable.id, reqId)).returning();
    res.json(updated);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/delete-requests/:id/reject", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  try {
    const [updated] = await db.update(deleteRequestsTable)
      .set({ status: "rejected", reviewedBy: user.id, reviewedAt: new Date(), reviewNote: req.body.note || null })
      .where(eq(deleteRequestsTable.id, parseInt(req.params.id))).returning();
    res.json(updated);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

async function performSoftDelete(entityType: string, entityId: number, deletedBy: number, entityName: string) {
  const expiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  switch (entityType) {
    case "client": {
      const [entity] = await db.select().from(clientsTable).where(eq(clientsTable.id, entityId));
      if (entity) {
        await db.insert(trashItemsTable).values({ entityType: "client", entityId, entityNumber: String(entityId), entityName: entity.name || entityName, entityData: entity as any, deletedBy, expiresAt: expiry });
        await db.update(clientsTable).set({ deletedAt: new Date() }).where(eq(clientsTable.id, entityId));
      }
      break;
    }
    case "supplier": {
      const [entity] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, entityId));
      if (entity) {
        await db.insert(trashItemsTable).values({ entityType: "supplier", entityId, entityNumber: String(entityId), entityName: (entity as any).name || entityName, entityData: entity as any, deletedBy, expiresAt: expiry });
        await db.update(suppliersTable).set({ deletedAt: new Date() }).where(eq(suppliersTable.id, entityId));
      }
      break;
    }
    case "product": {
      const [entity] = await db.select().from(productsTable).where(eq(productsTable.id, entityId));
      if (entity) {
        await db.insert(trashItemsTable).values({ entityType: "product", entityId, entityNumber: String(entityId), entityName: (entity as any).name || entityName, entityData: entity as any, deletedBy, expiresAt: expiry });
        await db.update(productsTable).set({ deletedAt: new Date() }).where(eq(productsTable.id, entityId));
      }
      break;
    }
    case "supplier_order": {
      const [entity] = await db.select().from(supplierOrdersTable).where(eq(supplierOrdersTable.id, entityId));
      if (entity) {
        await db.insert(trashItemsTable).values({ entityType: "supplier_order", entityId, entityNumber: String((entity as any).number || entityId), entityName: `Заказ поставщику #${(entity as any).number || entityId}`, entityData: entity as any, deletedBy, expiresAt: expiry });
        await db.update(supplierOrdersTable).set({ deletedAt: new Date() }).where(eq(supplierOrdersTable.id, entityId));
      }
      break;
    }
    case "order": {
      // Orders have complex cascade logic — import dynamically to avoid circular deps
      // For delete requests we do a simple soft-delete only
      const { customerOrdersTable } = await import("@workspace/db/schema");
      const [entity] = await db.select().from(customerOrdersTable).where(eq(customerOrdersTable.id, entityId));
      if (entity) {
        await db.insert(trashItemsTable).values({ entityType: "order", entityId, entityNumber: String((entity as any).number || entityId), entityName: `Заказ #${(entity as any).number || entityId}`, entityData: entity as any, deletedBy, expiresAt: expiry });
        await db.update(customerOrdersTable).set({ deletedAt: new Date() }).where(eq(customerOrdersTable.id, entityId));
      }
      break;
    }
    case "receipt": {
      const { receiptsTable } = await import("@workspace/db/schema");
      const [entity] = await db.select().from(receiptsTable).where(eq(receiptsTable.id, entityId));
      if (entity) {
        await db.insert(trashItemsTable).values({ entityType: "receipt", entityId, entityNumber: String((entity as any).number || entityId), entityName: `Приходная #${(entity as any).number || entityId}`, entityData: entity as any, deletedBy, expiresAt: expiry });
        await db.update(receiptsTable).set({ deletedAt: new Date() }).where(eq(receiptsTable.id, entityId));
      }
      break;
    }
    case "writeoff": {
      const { writeoffsTable } = await import("@workspace/db/schema");
      const [entity] = await db.select().from(writeoffsTable).where(eq(writeoffsTable.id, entityId));
      if (entity) {
        await db.insert(trashItemsTable).values({ entityType: "writeoff", entityId, entityNumber: String((entity as any).number || entityId), entityName: `Списание #${(entity as any).number || entityId}`, entityData: entity as any, deletedBy, expiresAt: expiry });
        await db.update(writeoffsTable).set({ deletedAt: new Date() }).where(eq(writeoffsTable.id, entityId));
      }
      break;
    }
    default:
      throw new Error(`Неизвестный тип сущности: ${entityType}`);
  }
}

export default router;
