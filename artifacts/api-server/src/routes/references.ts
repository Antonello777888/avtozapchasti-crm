import { Router } from "express";
import { db } from "@workspace/db";
import {
  organizationsTable, warehousesTable, customerOrdersTable, financeAccountsTable,
} from "@workspace/db/schema";
import { eq, or, isNotNull, count } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";
import { AppError, NotFoundError } from "../middlewares/error-handler.js";

const router = Router();

// ── Organizations ──────────────────────────────────────────────
router.get("/organizations", requireAuth, async (_req, res) => {
  res.json(await db.select().from(organizationsTable).orderBy(organizationsTable.name));
});

router.get("/organizations/:id", requireAuth, async (req, res) => {
  const [org] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, parseInt(req.params.id)));
  if (!org) throw new NotFoundError("Organization not found");
  res.json(org);
});

router.post("/organizations", requireAuth, async (req, res) => {
  const { name, inn, kpp, ogrn, address, phone, email, director, bankName, bik, checkingAccount, corrAccount, logoUrl, contractTemplate } = req.body;
  if (!name?.trim()) throw new AppError(400, "Название обязательно");
  const [org] = await db.insert(organizationsTable).values({
    name, inn, kpp, ogrn, address, phone, email, director,
    bankName, bik, checkingAccount, corrAccount, logoUrl, contractTemplate,
  }).returning();
  res.status(201).json(org);
});

router.put("/organizations/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, inn, kpp, ogrn, address, phone, email, director, bankName, bik, checkingAccount, corrAccount, logoUrl, contractTemplate, isActive } = req.body;
  if (!name?.trim()) throw new AppError(400, "Название обязательно");
  const [org] = await db.update(organizationsTable).set({
    name, inn, kpp, ogrn, address, phone, email, director,
    bankName, bik, checkingAccount, corrAccount, logoUrl, contractTemplate,
    isActive: isActive !== undefined ? isActive : true,
    updatedAt: new Date(),
  }).where(eq(organizationsTable.id, id)).returning();
  res.json(org);
});

router.delete("/organizations/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  // Check if org is used anywhere
  const [whCount] = await db.select({ c: count() }).from(warehousesTable).where(eq(warehousesTable.organizationId, id));
  if (Number(whCount?.c) > 0) {
    throw new AppError(409, `Организация используется в ${whCount.c} складах. Сначала измените склады.`);
  }
  const [ordCount] = await db.select({ c: count() }).from(customerOrdersTable).where(eq(customerOrdersTable.organizationId as any, id));
  if (Number(ordCount?.c) > 0) {
    throw new AppError(409, `Организация используется в ${ordCount.c} заказах покупателей.`);
  }
  const [finCount] = await db.select({ c: count() }).from(financeAccountsTable).where(eq(financeAccountsTable.organizationId as any, id));
  if (Number(finCount?.c) > 0) {
    throw new AppError(409, `Организация используется в ${finCount.c} счетах/кассах.`);
  }
  await db.update(organizationsTable).set({ isActive: false, updatedAt: new Date() }).where(eq(organizationsTable.id, id));
  res.json({ success: true });
});

export default router;
