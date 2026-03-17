import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq, ne } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import crypto from "crypto";

const router: IRouter = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "bizru_salt").digest("hex");
}

router.get("/users", requireAuth, requireRole("admin"), async (_req, res) => {
  try {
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
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/users", requireAuth, requireRole("admin"), async (req, res) => {
  const { email, name, password, role, salaryPercent } = req.body;
  try {
    const [user] = await db.insert(usersTable).values({
      email,
      name,
      passwordHash: hashPassword(password),
      role: role || "manager",
      salaryPercent: salaryPercent ? String(salaryPercent) : "10",
    }).returning();
    const { passwordHash: _, ...safeUser } = user;
    res.status(201).json(safeUser);
  } catch (e: any) {
    if (e?.code === "23505") return res.status(400).json({ error: "Email already exists" });
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/users/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, email, role, isActive, salaryPercent, password } = req.body;
  const currentUser = (req as any).currentUser;
  if (isActive === false && currentUser.id === id) {
    return res.status(400).json({ error: "Cannot deactivate yourself" });
  }
  try {
    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (role !== undefined) updateData.role = role;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (salaryPercent !== undefined) updateData.salaryPercent = String(salaryPercent);
    if (password) updateData.passwordHash = hashPassword(password);
    const [updated] = await db.update(usersTable).set(updateData).where(eq(usersTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    const { passwordHash: _, ...safeUser } = updated;
    res.json(safeUser);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/users/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  const currentUser = (req as any).currentUser;
  if (currentUser.id === id) {
    return res.status(400).json({ error: "Cannot delete yourself" });
  }
  try {
    await db.delete(usersTable).where(eq(usersTable.id, id));
    res.json({ success: true, message: "User deleted" });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
