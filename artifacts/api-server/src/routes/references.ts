import { Router } from "express";
import { db } from "@workspace/db";
import { organizationsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

// ── Organizations ──────────────────────────────────────────────
router.get("/organizations", requireAuth, async (_req, res) => {
  try {
    res.json(await db.select().from(organizationsTable).orderBy(organizationsTable.name));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/organizations/:id", requireAuth, async (req, res) => {
  try {
    const [org] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, parseInt(req.params.id)));
    if (!org) return res.status(404).json({ error: "Not found" });
    res.json(org);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/organizations", requireAuth, async (req, res) => {
  const { name, inn, kpp, ogrn, address, phone, email, director, bankName, bik, checkingAccount, corrAccount, logoUrl, contractTemplate } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: "Название обязательно" });
  try {
    const [org] = await db.insert(organizationsTable).values({
      name, inn, kpp, ogrn, address, phone, email, director,
      bankName, bik, checkingAccount, corrAccount, logoUrl, contractTemplate,
    }).returning();
    res.status(201).json(org);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/organizations/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, inn, kpp, ogrn, address, phone, email, director, bankName, bik, checkingAccount, corrAccount, logoUrl, contractTemplate, isActive } = req.body;
  try {
    const [org] = await db.update(organizationsTable).set({
      name, inn, kpp, ogrn, address, phone, email, director,
      bankName, bik, checkingAccount, corrAccount, logoUrl, contractTemplate,
      isActive: isActive !== undefined ? isActive : true,
      updatedAt: new Date(),
    }).where(eq(organizationsTable.id, id)).returning();
    res.json(org);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/organizations/:id", requireAuth, async (req, res) => {
  try {
    await db.update(organizationsTable).set({ isActive: false }).where(eq(organizationsTable.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
