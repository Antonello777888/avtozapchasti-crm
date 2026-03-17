import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { modulesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router: IRouter = Router();

router.get("/modules", requireAuth, async (_req, res) => {
  try {
    const modules = await db.select().from(modulesTable).orderBy(modulesTable.order);
    res.json(modules);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/modules/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  const { isEnabled } = req.body;
  try {
    const [updated] = await db.update(modulesTable)
      .set({ isEnabled })
      .where(eq(modulesTable.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
