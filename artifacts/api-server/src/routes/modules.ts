import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { modulesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { updateModuleSchema } from "../schemas.js";
import { NotFoundError } from "../middlewares/error-handler.js";

const router: IRouter = Router();

router.get("/modules", requireAuth, async (_req, res) => {
  const modules = await db.select().from(modulesTable).orderBy(modulesTable.order);
  res.json(modules);
});

router.put("/modules/:id", requireAuth, validate(updateModuleSchema), async (req, res) => {
  const { id } = req.params;
  const { isEnabled } = req.body;
  const [updated] = await db.update(modulesTable)
    .set({ isEnabled })
    .where(eq(modulesTable.id, id))
    .returning();
  if (!updated) throw new NotFoundError("Module not found");
  res.json(updated);
});

export default router;
