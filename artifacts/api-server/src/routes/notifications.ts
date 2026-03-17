import { Router } from "express";
import { db } from "@workspace/db";
import { auditLogTable, deleteRequestsTable } from "@workspace/db/schema";
import { eq, desc, sql, and } from "drizzle-orm";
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
    const conds: any[] = [];
    if (user.role === "manager") conds.push(eq(deleteRequestsTable.requestedBy, user.id));
    const requests = await db.select().from(deleteRequestsTable)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(deleteRequestsTable.createdAt));
    res.json(requests);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/delete-requests", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { entityType, entityId, reason } = req.body;
  try {
    const [request] = await db.insert(deleteRequestsTable).values({
      entityType, entityId, reason, requestedBy: user.id, status: "pending",
    }).returning();
    res.status(201).json(request);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/delete-requests/:id/approve", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  try {
    const [request] = await db.update(deleteRequestsTable)
      .set({ status: "approved", reviewedBy: user.id, reviewedAt: new Date() })
      .where(eq(deleteRequestsTable.id, parseInt(req.params.id))).returning();
    res.json(request);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/delete-requests/:id/reject", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  try {
    const [request] = await db.update(deleteRequestsTable)
      .set({ status: "rejected", reviewedBy: user.id, reviewedAt: new Date() })
      .where(eq(deleteRequestsTable.id, parseInt(req.params.id))).returning();
    res.json(request);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
