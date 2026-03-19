import { Router } from "express";
import { db } from "@workspace/db";
import {
  financeAccountsTable, paymentsTable, paymentItemsTable,
  customerOrdersTable, usersTable,
} from "@workspace/db/schema";
import { eq, ilike, sql, and, desc, gte, lte, isNull, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

// ── Finance accounts ──────────────────────────────────────────────
router.get("/finance/accounts", requireAuth, async (_req, res) => {
  try {
    const accounts = await db.select().from(financeAccountsTable)
      .where(eq(financeAccountsTable.isActive, true));
    res.json(accounts);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/finance/accounts/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [account] = await db.select().from(financeAccountsTable).where(eq(financeAccountsTable.id, id));
    if (!account) return res.status(404).json({ error: "Счёт не найден" });
    res.json(account);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/finance/accounts", requireAuth, requireRole("admin"), async (req, res) => {
  const { organizationId, name, type, balance } = req.body;
  try {
    const [account] = await db.insert(financeAccountsTable).values({
      organizationId, name, type, balance: String(balance || 0), isActive: true,
    }).returning();
    res.status(201).json(account);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/finance/accounts/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, type, isActive } = req.body;
  try {
    const [account] = await db.update(financeAccountsTable)
      .set({ name, type, isActive, updatedAt: new Date() })
      .where(eq(financeAccountsTable.id, id)).returning();
    res.json(account);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Payments / transactions ──────────────────────────────────────────────
router.get("/finance/payments", requireAuth, async (req, res) => {
  const { type, accountId, dateFrom, dateTo, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const conds: any[] = [isNull(paymentsTable.deletedAt)];
    if (type) conds.push(eq(paymentsTable.type, type as any));
    if (dateFrom) conds.push(gte(paymentsTable.createdAt, new Date(dateFrom)));
    if (dateTo) conds.push(lte(paymentsTable.createdAt, new Date(dateTo)));
    if (accountId) {
      const paymentIds = await db.select({ paymentId: paymentItemsTable.paymentId })
        .from(paymentItemsTable)
        .where(eq(paymentItemsTable.accountId, parseInt(accountId)));
      const ids = paymentIds.map(p => p.paymentId);
      if (ids.length === 0) return res.json({ data: [], total: 0, page: pageNum, limit: limitNum });
      conds.push(inArray(paymentsTable.id, ids));
    }
    const where = and(...conds);

    const [total] = await db.select({ count: sql<number>`count(*)` }).from(paymentsTable).where(where);
    const rows = await db.select({
      payment: paymentsTable,
      orderNumber: customerOrdersTable.number,
      createdByName: usersTable.name,
    })
      .from(paymentsTable)
      .leftJoin(customerOrdersTable, eq(paymentsTable.orderId, customerOrdersTable.id))
      .leftJoin(usersTable, eq(paymentsTable.createdBy, usersTable.id))
      .where(where)
      .orderBy(desc(paymentsTable.createdAt)).limit(limitNum).offset(offset);
    const payments = rows.map(r => ({ ...r.payment, orderNumber: r.orderNumber, createdByName: r.createdByName }));
    res.json({ data: payments, total: Number(total.count), page: pageNum, limit: limitNum });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Summary / P&L ──────────────────────────────────────────────
router.get("/finance/summary", requireAuth, async (req, res) => {
  const { dateFrom, dateTo } = req.query as Record<string, string>;
  try {
    const accounts = await db.select().from(financeAccountsTable).where(eq(financeAccountsTable.isActive, true));
    const totalBalance = accounts.reduce((s, a) => s + Number(a.balance), 0);

    const conds: any[] = [isNull(paymentsTable.deletedAt)];
    if (dateFrom) conds.push(gte(paymentsTable.createdAt, new Date(dateFrom)));
    if (dateTo) conds.push(lte(paymentsTable.createdAt, new Date(dateTo)));
    const where = and(...conds);

    const payments = await db.select().from(paymentsTable).where(where);
    const income = payments.filter(p => p.type === "income").reduce((s, p) => s + Number(p.totalAmount), 0);
    const expense = payments.filter(p => p.type === "expense").reduce((s, p) => s + Number(p.totalAmount), 0);
    const profit = income - expense;

    res.json({ accounts, totalBalance, income, expense, profit, paymentCount: payments.length });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Create standalone payment (expense/income) ──────────────────────────────────────────────
router.post("/finance/payments", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { type = "expense", totalAmount, comment, accountId } = req.body;
  if (!comment?.trim()) return res.status(400).json({ error: "Причина обязательна" });
  try {
    const [payment] = await db.insert(paymentsTable).values({
      type, totalAmount: String(totalAmount), comment, createdBy: user.id,
    }).returning();
    if (accountId && totalAmount) {
      await db.insert(paymentItemsTable).values({
        paymentId: payment.id, accountId: Number(accountId), amount: String(totalAmount),
      });
      const delta = type === "income" ? Number(totalAmount) : -Number(totalAmount);
      await db.execute(sql`UPDATE finance_accounts SET balance = balance + ${delta} WHERE id = ${Number(accountId)}`);
    }
    res.status(201).json(payment);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Manual transfer between accounts ──────────────────────────────────────────────
router.post("/finance/transfer", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  const { fromAccountId, toAccountId, amount, comment } = req.body;
  try {
    const [payment] = await db.insert(paymentsTable).values({
      type: "transfer" as any, totalAmount: String(amount), comment: `Перевод: ${comment || ""}`, createdBy: user.id,
    }).returning();
    await db.execute(sql`UPDATE finance_accounts SET balance = balance - ${Number(amount)} WHERE id = ${fromAccountId}`);
    await db.execute(sql`UPDATE finance_accounts SET balance = balance + ${Number(amount)} WHERE id = ${toAccountId}`);
    res.status(201).json(payment);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
