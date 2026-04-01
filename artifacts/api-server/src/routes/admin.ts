import { Router } from "express";
import { db } from "@workspace/db";
import { organizationsTable, warehousesTable, unitsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

// ── Organizations ──────────────────────────────────────────────
router.get("/organizations", requireAuth, async (_req, res) => {
  res.json(await db.select().from(organizationsTable).where(eq(organizationsTable.isActive, true)));
});

router.post("/organizations", requireAuth, requireRole("admin"), async (req, res) => {
  const { name, inn, kpp, ogrn, address, phone, email, director, contractTemplate } = req.body;
  const [org] = await db.insert(organizationsTable).values({
    name, inn, kpp, ogrn, address, phone, email, director, contractTemplate, isActive: true,
  }).returning();
  res.status(201).json(org);
});

router.put("/organizations/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const { name, inn, kpp, ogrn, address, phone, email, director, contractTemplate, isActive } = req.body;
  const [org] = await db.update(organizationsTable)
    .set({ name, inn, kpp, ogrn, address, phone, email, director, contractTemplate, isActive, updatedAt: new Date() })
    .where(eq(organizationsTable.id, parseInt(req.params.id))).returning();
  res.json(org);
});

// ── Warehouses ──────────────────────────────────────────────
router.get("/admin/warehouses", requireAuth, requireRole("admin"), async (_req, res) => {
  res.json(await db.select().from(warehousesTable));
});

router.post("/admin/warehouses", requireAuth, requireRole("admin"), async (req, res) => {
  const { organizationId, name, address } = req.body;
  const [wh] = await db.insert(warehousesTable).values({ organizationId, name, address, isActive: true }).returning();
  res.status(201).json(wh);
});

router.put("/admin/warehouses/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const { name, address, isActive } = req.body;
  const [wh] = await db.update(warehousesTable)
    .set({ name, address, isActive, updatedAt: new Date() })
    .where(eq(warehousesTable.id, parseInt(req.params.id))).returning();
  res.json(wh);
});

// ── Units ──────────────────────────────────────────────
router.get("/admin/units", requireAuth, requireRole("admin"), async (_req, res) => {
  res.json(await db.select().from(unitsTable));
});

router.post("/admin/units", requireAuth, requireRole("admin"), async (req, res) => {
  const { name, shortName } = req.body;
  const [unit] = await db.insert(unitsTable).values({ name, shortName }).returning();
  res.status(201).json(unit);
});

export default router;
