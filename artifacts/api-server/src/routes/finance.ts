import { Router } from "express";
import { db } from "@workspace/db";
import {
  financeAccountsTable, paymentsTable, paymentItemsTable,
  customerOrdersTable, usersTable,
} from "@workspace/db/schema";
import { eq, ilike, sql, and, desc, gte, lte, isNull, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { createAccountSchema, updateAccountSchema, createPaymentSchema, createTransferSchema } from "../schemas.js";
import { AppError, NotFoundError } from "../middlewares/error-handler.js";

const router = Router();

// ── Finance accounts ──────────────────────────────────────────────
router.get("/finance/accounts", requireAuth, async (_req, res) => {
  const accounts = await db.select().from(financeAccountsTable)
    .where(eq(financeAccountsTable.isActive, true));
  res.json(accounts);
});

router.get("/finance/accounts/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const [account] = await db.select().from(financeAccountsTable).where(eq(financeAccountsTable.id, id));
  if (!account) throw new NotFoundError("Счёт не найден");
  res.json(account);
});

router.post("/finance/accounts", requireAuth, requireRole("admin"), validate(createAccountSchema), async (req, res) => {
  const { organizationId, name, type, balance } = req.body;
  const [account] = await db.insert(financeAccountsTable).values({
    organizationId, name, type, balance: String(balance || 0), isActive: true,
  }).returning();
  res.status(201).json(account);
});

router.put("/finance/accounts/:id", requireAuth, requireRole("admin"), validate(updateAccountSchema), async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, type, isActive } = req.body;
  const [account] = await db.update(financeAccountsTable)
    .set({ name, type, isActive, updatedAt: new Date() })
    .where(eq(financeAccountsTable.id, id)).returning();
  if (!account) throw new NotFoundError("Счёт не найден");
  res.json(account);
});

router.delete("/finance/accounts/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  const [account] = await db.select().from(financeAccountsTable).where(eq(financeAccountsTable.id, id));
  if (!account) throw new NotFoundError("Счёт не найден");
  if (Number(account.balance) !== 0) throw new AppError(400, "Нельзя удалить счёт с ненулевым балансом");
  const [updated] = await db.update(financeAccountsTable)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(financeAccountsTable.id, id)).returning();
  res.json(updated);
});

// ── Payments / transactions ──────────────────────────────────────────────
router.get("/finance/payments", requireAuth, async (req, res) => {
  const { type, accountId, dateFrom, dateTo, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;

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
});

router.delete("/finance/payments/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  const [payment] = await db.select().from(paymentsTable).where(and(eq(paymentsTable.id, id), isNull(paymentsTable.deletedAt)));
  if (!payment) throw new NotFoundError("Транзакция не найдена");

  await db.transaction(async (tx) => {
    // Reverse balance changes for each payment item
    const items = await tx.select().from(paymentItemsTable).where(eq(paymentItemsTable.paymentId, id));
    for (const item of items) {
      const delta = payment.type === "income" ? -Number(item.amount) : Number(item.amount);
      await tx.execute(sql`UPDATE finance_accounts SET balance = balance + ${delta} WHERE id = ${item.accountId}`);
    }
    await tx.update(paymentsTable).set({ deletedAt: new Date() }).where(eq(paymentsTable.id, id));
  });
  res.json({ success: true });
});

// ── Summary / P&L ──────────────────────────────────────────────
router.get("/finance/summary", requireAuth, async (req, res) => {
  const { dateFrom, dateTo } = req.query as Record<string, string>;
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
});

// ── Create standalone payment (expense/income) ──────────────────────────────────────────────
router.post("/finance/payments", requireAuth, validate(createPaymentSchema), async (req, res) => {
  const user = (req as any).currentUser;
  const { type, totalAmount, comment, accountId } = req.body;
  const payment = await db.transaction(async (tx) => {
    const [p] = await tx.insert(paymentsTable).values({
      type, totalAmount: String(totalAmount), comment, createdBy: user.id,
    }).returning();
    if (accountId && totalAmount) {
      await tx.insert(paymentItemsTable).values({
        paymentId: p.id, accountId: Number(accountId), amount: String(totalAmount),
      });
      const delta = type === "income" ? Number(totalAmount) : -Number(totalAmount);
      await tx.execute(sql`UPDATE finance_accounts SET balance = balance + ${delta} WHERE id = ${Number(accountId)}`);
    }
    return p;
  });
  res.status(201).json(payment);
});

// ── Manual transfer between accounts ──────────────────────────────────────────────
router.post("/finance/transfer", requireAuth, requireRole("admin"), validate(createTransferSchema), async (req, res) => {
  const user = (req as any).currentUser;
  const { fromAccountId, toAccountId, amount, comment } = req.body;
  if (fromAccountId === toAccountId) {
    throw new AppError(400, "Нельзя перевести на тот же счёт");
  }
  const payment = await db.transaction(async (tx) => {
    const [from] = await tx.select().from(financeAccountsTable).where(eq(financeAccountsTable.id, fromAccountId));
    if (!from) throw new AppError(404, "Счёт-источник не найден");
    if (Number(from.balance) < Number(amount)) throw new AppError(400, "Недостаточно средств на счёте");
    const [to] = await tx.select().from(financeAccountsTable).where(eq(financeAccountsTable.id, toAccountId));
    if (!to) throw new AppError(404, "Счёт-получатель не найден");

    const [p] = await tx.insert(paymentsTable).values({
      type: "transfer" as any, totalAmount: String(amount), comment: `Перевод: ${comment || ""}`, createdBy: user.id,
    }).returning();
    await tx.execute(sql`UPDATE finance_accounts SET balance = balance - ${Number(amount)} WHERE id = ${fromAccountId}`);
    await tx.execute(sql`UPDATE finance_accounts SET balance = balance + ${Number(amount)} WHERE id = ${toAccountId}`);
    return p;
  });
  res.status(201).json(payment);
});

export default router;
