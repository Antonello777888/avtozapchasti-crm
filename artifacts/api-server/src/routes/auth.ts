import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

const router: IRouter = Router();

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  // Support legacy SHA-256 hashes during migration
  if (hash.length === 64 && /^[0-9a-f]+$/.test(hash)) {
    const { createHash } = await import("crypto");
    const legacy = createHash("sha256").update(password + "bizru_salt").digest("hex");
    if (legacy === hash) return true;
  }
  return bcrypt.compare(password, hash);
}

router.get("/auth/me", async (req, res) => {
  const session = (req as any).session;
  if (!session?.userId) {
    return res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, session.userId));
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  const { passwordHash: _, ...safeUser } = user;
  res.json(safeUser);
});

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Bad request", message: "Email and password required" });
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ error: "Unauthorized", message: "Invalid credentials" });
  }
  if (!user.isActive) {
    return res.status(401).json({ error: "Unauthorized", message: "Account is disabled" });
  }
  (req as any).session = { userId: user.id };
  const { passwordHash: _, ...safeUser } = user;
  res.json({ user: safeUser, token: `session_${user.id}` });
});

router.post("/auth/logout", (req, res) => {
  (req as any).session = null;
  res.json({ success: true, message: "Logged out" });
});

export default router;
