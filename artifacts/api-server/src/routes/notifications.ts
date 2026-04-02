import { Router } from "express";
import { db } from "@workspace/db";
import { auditLogTable, deleteRequestsTable, clientsTable, suppliersTable, productsTable, supplierOrdersTable, trashItemsTable, financeAccountsTable, paymentsTable, paymentItemsTable } from "@workspace/db/schema";
import { eq, desc, sql, and, isNull } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { AppError, NotFoundError } from "../middlewares/error-handler.js";
import { validate } from "../middlewares/validate.js";
import { createDeleteRequestSchema } from "../schemas.js";

const router = Router();

// ── Audit log ──────────────────────────────────────────────
router.get("/audit", requireAuth, requireRole("admin"), async (req, res) => {
  const { page = "1", limit = "30" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  const [total] = await db.select({ count: sql<number>`count(*)` }).from(auditLogTable);
  const logs = await db.select().from(auditLogTable)
    .orderBy(desc(auditLogTable.createdAt)).limit(limitNum).offset(offset);
  res.json({ data: logs, total: Number(total.count), page: pageNum, limit: limitNum });
});

// ── Delete requests ──────────────────────────────────────────────
router.get("/delete-requests", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { status } = req.query as Record<string, string>;
  const conds: any[] = [];
  if (user.role === "manager") conds.push(eq(deleteRequestsTable.requestedBy, user.id));
  if (status) conds.push(eq(deleteRequestsTable.status, status as any));
  const requests = await db.select().from(deleteRequestsTable)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(deleteRequestsTable.requestedAt));
  res.json(requests);
});

router.get("/delete-requests/count", requireAuth, requireRole("admin"), async (req, res) => {
  const [row] = await db.select({ count: sql<number>`count(*)` })
    .from(deleteRequestsTable)
    .where(eq(deleteRequestsTable.status, "pending"));
  res.json({ count: Number(row.count) });
});

router.post("/delete-requests", requireAuth, validate(createDeleteRequestSchema), async (req, res) => {
  const user = (req as any).currentUser;
  const { entityType, entityId, entityDescription, reason } = req.body;
  const [request] = await db.insert(deleteRequestsTable).values({
    entityType, entityId, entityDescription, reason, requestedBy: user.id, status: "pending",
  }).returning();
  res.status(201).json(request);
});

router.put("/delete-requests/:id/approve", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  const reqId = parseInt(req.params.id);
  const [request] = await db.select().from(deleteRequestsTable).where(eq(deleteRequestsTable.id, reqId));
  if (!request) throw new NotFoundError("Запрос не найден");
  if (request.status !== "pending") throw new AppError(400, "Запрос уже обработан");

  // Perform the actual soft-delete based on entity type
  await performSoftDelete(request.entityType, request.entityId, user.id, request.entityDescription || "");

  const [updated] = await db.update(deleteRequestsTable)
    .set({ status: "approved", reviewedBy: user.id, reviewedAt: new Date(), reviewNote: req.body.note || null })
    .where(eq(deleteRequestsTable.id, reqId)).returning();
  res.json(updated);
});

router.put("/delete-requests/:id/reject", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  const [updated] = await db.update(deleteRequestsTable)
    .set({ status: "rejected", reviewedBy: user.id, reviewedAt: new Date(), reviewNote: req.body.note || null })
    .where(eq(deleteRequestsTable.id, parseInt(req.params.id))).returning();
  res.json(updated);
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
    case "account": {
      const [entity] = await db.select().from(financeAccountsTable).where(eq(financeAccountsTable.id, entityId));
      if (entity) {
        if (Number(entity.balance) !== 0) throw new AppError(400, "Нельзя удалить счёт с ненулевым балансом");
        await db.insert(trashItemsTable).values({ entityType: "account", entityId, entityNumber: String(entityId), entityName: entity.name || entityName, entityData: entity as any, deletedBy, expiresAt: expiry });
        await db.update(financeAccountsTable).set({ isActive: false, updatedAt: new Date() }).where(eq(financeAccountsTable.id, entityId));
      }
      break;
    }
    case "payment": {
      const [entity] = await db.select().from(paymentsTable).where(and(eq(paymentsTable.id, entityId), isNull(paymentsTable.deletedAt)));
      if (entity) {
        await db.transaction(async (tx) => {
          const items = await tx.select().from(paymentItemsTable).where(eq(paymentItemsTable.paymentId, entityId));
          for (const item of items) {
            const delta = entity.type === "income" ? -Number(item.amount) : Number(item.amount);
            await tx.execute(sql`UPDATE finance_accounts SET balance = balance + ${delta} WHERE id = ${item.accountId}`);
          }
          await tx.insert(trashItemsTable).values({ entityType: "payment", entityId, entityNumber: String(entityId), entityName: `Транзакция #${entityId}`, entityData: entity as any, deletedBy, expiresAt: expiry });
          await tx.update(paymentsTable).set({ deletedAt: new Date() }).where(eq(paymentsTable.id, entityId));
        });
      }
      break;
    }
    default:
      throw new Error(`Неизвестный тип сущности: ${entityType}`);
  }
}

export default router;
