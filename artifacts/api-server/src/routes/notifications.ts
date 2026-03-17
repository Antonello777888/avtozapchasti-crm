import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router: IRouter = Router();

router.get("/notifications", requireAuth, async (req, res) => {
  const currentUser = (req as any).currentUser;
  try {
    const notifications = await db.select().from(notificationsTable)
      .where(sql`${notificationsTable.userId} = ${currentUser.id} OR ${notificationsTable.userId} IS NULL`)
      .orderBy(sql`${notificationsTable.createdAt} DESC`)
      .limit(20);
    res.json(notifications);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/notifications/:id/read", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.update(notificationsTable).set({ isRead: true }).where(eq(notificationsTable.id, id));
    res.json({ success: true, message: "Marked as read" });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
