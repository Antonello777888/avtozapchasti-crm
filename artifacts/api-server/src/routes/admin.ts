import { Router } from "express";
import { db } from "@workspace/db";
import { organizationsTable, warehousesTable, unitsTable } from "@workspace/db/schema";
import { eq, isNull } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

// ── Organizations ──────────────────────────────────────────────
router.get("/organizations", requireAuth, async (_req, res) => {
  try { res.json(await db.select().from(organizationsTable).where(eq(organizationsTable.isActive, true))); }
  catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/organizations", requireAuth, requireRole("admin"), async (req, res) => {
  const { name, inn, kpp, ogrn, address, phone, email, director, contractTemplate } = req.body;
  try {
    const [org] = await db.insert(organizationsTable).values({
      name, inn, kpp, ogrn, address, phone, email, director, contractTemplate, isActive: true,
    }).returning();
    res.status(201).json(org);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/organizations/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const { name, inn, kpp, ogrn, address, phone, email, director, contractTemplate, isActive } = req.body;
  try {
    const [org] = await db.update(organizationsTable)
      .set({ name, inn, kpp, ogrn, address, phone, email, director, contractTemplate, isActive, updatedAt: new Date() })
      .where(eq(organizationsTable.id, parseInt(req.params.id))).returning();
    res.json(org);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Warehouses ──────────────────────────────────────────────
router.get("/admin/warehouses", requireAuth, requireRole("admin"), async (_req, res) => {
  try { res.json(await db.select().from(warehousesTable)); }
  catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/admin/warehouses", requireAuth, requireRole("admin"), async (req, res) => {
  const { organizationId, name, address } = req.body;
  try {
    const [wh] = await db.insert(warehousesTable).values({ organizationId, name, address, isActive: true }).returning();
    res.status(201).json(wh);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/admin/warehouses/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const { name, address, isActive } = req.body;
  try {
    const [wh] = await db.update(warehousesTable)
      .set({ name, address, isActive, updatedAt: new Date() })
      .where(eq(warehousesTable.id, parseInt(req.params.id))).returning();
    res.json(wh);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Units ──────────────────────────────────────────────
router.get("/admin/units", requireAuth, requireRole("admin"), async (_req, res) => {
  try { res.json(await db.select().from(unitsTable)); }
  catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/admin/units", requireAuth, requireRole("admin"), async (req, res) => {
  const { name, shortName } = req.body;
  try {
    const [unit] = await db.insert(unitsTable).values({ name, shortName }).returning();
    res.status(201).json(unit);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
