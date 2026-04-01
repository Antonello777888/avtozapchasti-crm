import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { createUserSchema, updateUserSchema } from "../schemas.js";
import { AppError, NotFoundError } from "../middlewares/error-handler.js";
import { hashPassword } from "./auth.js";

const router: IRouter = Router();

router.get("/users", requireAuth, requireRole("admin"), async (_req, res) => {
  const users = await db.select({
    id: usersTable.id,
    email: usersTable.email,
    name: usersTable.name,
    role: usersTable.role,
    isActive: usersTable.isActive,
    salaryPercent: usersTable.salaryPercent,
    phone: usersTable.phone,
    createdAt: usersTable.createdAt,
  }).from(usersTable);
  res.json(users);
});

router.post("/users", requireAuth, requireRole("admin"), validate(createUserSchema), async (req, res) => {
  const { email, name, password, role, salaryPercent } = req.body;
  const [user] = await db.insert(usersTable).values({
    email,
    name,
    passwordHash: await hashPassword(password),
    role: role || "manager",
    salaryPercent: salaryPercent ? String(salaryPercent) : "10",
  }).returning();
  const { passwordHash: _, ...safeUser } = user;
  res.status(201).json(safeUser);
});

router.put("/users/:id", requireAuth, requireRole("admin"), validate(updateUserSchema), async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, email, role, isActive, salaryPercent, password } = req.body;
  const currentUser = (req as any).currentUser;
  if (isActive === false && currentUser.id === id) {
    throw new AppError(400, "Cannot deactivate yourself");
  }
  const updateData: Record<string, unknown> = {};
  if (name !== undefined) updateData.name = name;
  if (email !== undefined) updateData.email = email;
  if (role !== undefined) updateData.role = role;
  if (isActive !== undefined) updateData.isActive = isActive;
  if (salaryPercent !== undefined) updateData.salaryPercent = String(salaryPercent);
  if (password) updateData.passwordHash = await hashPassword(password);
  const [updated] = await db.update(usersTable).set(updateData).where(eq(usersTable.id, id)).returning();
  if (!updated) throw new NotFoundError("User not found");
  const { passwordHash: _, ...safeUser } = updated;
  res.json(safeUser);
});

router.delete("/users/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  const currentUser = (req as any).currentUser;
  if (currentUser.id === id) {
    throw new AppError(400, "Cannot delete yourself");
  }
  await db.delete(usersTable).where(eq(usersTable.id, id));
  res.json({ success: true, message: "User deleted" });
});

export default router;
