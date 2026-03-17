import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const router: IRouter = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "bizru_salt").digest("hex");
}

router.get("/auth/me", (req, res) => {
  const session = (req as any).session;
  if (!session?.userId) {
    return res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
  }
  db.select().from(usersTable).where(eq(usersTable.id, session.userId)).then(([user]) => {
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    const { passwordHash: _, ...safeUser } = user;
    res.json(safeUser);
  }).catch(() => res.status(500).json({ error: "Server error" }));
});

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Bad request", message: "Email and password required" });
  }
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));
    if (!user || user.passwordHash !== hashPassword(password)) {
      return res.status(401).json({ error: "Unauthorized", message: "Invalid credentials" });
    }
    if (!user.isActive) {
      return res.status(401).json({ error: "Unauthorized", message: "Account is disabled" });
    }
    (req as any).session = { userId: user.id };
    const { passwordHash: _, ...safeUser } = user;
    res.json({ user: safeUser, token: `session_${user.id}` });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/auth/logout", (req, res) => {
  (req as any).session = null;
  res.json({ success: true, message: "Logged out" });
});

export default router;
export { hashPassword };
