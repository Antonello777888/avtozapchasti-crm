import { Router } from "express";
import { db } from "@workspace/db";
import { trashItemsTable } from "@workspace/db/schema";
import { eq, lt, desc, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

// ── List trash items ──────────────────────────────────────────────
router.get("/trash", requireAuth, async (req, res) => {
  const { type } = req.query as Record<string, string>;
  try {
    // Auto-purge expired items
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
