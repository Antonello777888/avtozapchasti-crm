import { Router } from "express";
import { db } from "@workspace/db";
import {
  customerOrdersTable, customerOrderItemsTable, paymentsTable,
  productsTable, stockLevelsTable, usersTable, clientsTable,
  realizationsTable, returnsTable, receiptsTable,
} from "@workspace/db/schema";
import { sql, gte, lte, and, eq, desc, isNull } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

// ── Dashboard summary ──────────────────────────────────────────────
router.get("/reports/dashboard", requireAuth, async (req, res) => {
  const { dateFrom, dateTo } = req.query as Record<string, string>;
  try {
    const dateConds: any[] = [];
    if (dateFrom) dateConds.push(gte(customerOrdersTable.createdAt, new Date(dateFrom)));
    if (dateTo) dateConds.push(lte(customerOrdersTable.createdAt, new Date(dateTo)));
    const dateWhere = dateConds.length ? and(...dateConds) : undefined;

    const orderStatsConds: any[] = [isNull(customerOrdersTable.deletedAt)];
    if (dateWhere) orderStatsConds.push(dateWhere);
    const [orderStats] = await db.select({
      total: sql<number>`count(*)`,
      revenue: sql<number>`coalesce(sum(total_revenue::numeric), 0)`,
      cost: sql<number>`coalesce(sum(total_cost::numeric), 0)`,
    }).from(customerOrdersTable).where(and(...orderStatsConds));

    const payStatsConds: any[] = [isNull(paymentsTable.deletedAt)];
    if (dateFrom) payStatsConds.push(gte(paymentsTable.createdAt, new Date(dateFrom)));
    if (dateTo) payStatsConds.push(lte(paymentsTable.createdAt, new Date(dateTo)));
    const [payStats] = await db.select({
      income: sql<number>`coalesce(sum(case when type = 'income' then total_amount::numeric else 0 end), 0)`,
      expense: sql<number>`coalesce(sum(case when type = 'expense' then total_amount::numeric else 0 end), 0)`,
    }).from(paymentsTable).where(and(...payStatsConds));

    const [clientCount] = await db.select({ count: sql<number>`count(*)` }).from(clientsTable).where(isNull(clientsTable.deletedAt));
    const [productCount] = await db.select({ count: sql<number>`count(*)` }).from(productsTable).where(isNull(productsTable.deletedAt));

    const recentOrders = await db.select({
      order: customerOrdersTable, clientName: clientsTable.name,
    }).from(customerOrdersTable)
      .leftJoin(clientsTable, eq(customerOrdersTable.clientId, clientsTable.id))
      .where(isNull(customerOrdersTable.deletedAt))
      .orderBy(desc(customerOrdersTable.createdAt)).limit(5);

    res.json({
      orders: {
        total: Number(orderStats.total),
        revenue: Number(orderStats.revenue),
        cost: Number(orderStats.cost),
        profit: Number(orderStats.revenue) - Number(orderStats.cost),
      },
      payments: {
        income: Number(payStats.income),
        expense: Number(payStats.expense),
        net: Number(payStats.income) - Number(payStats.expense),
      },
      clients: Number(clientCount.count),
      products: Number(productCount.count),
      recentOrders: recentOrders.map(r => ({ ...r.order, clientName: r.clientName })),
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── P&L report ──────────────────────────────────────────────
router.get("/reports/pnl", requireAuth, async (req, res) => {
  const { dateFrom, dateTo } = req.query as Record<string, string>;
  try {
    const conds: any[] = [isNull(customerOrdersTable.deletedAt)];
    if (dateFrom) conds.push(gte(customerOrdersTable.createdAt, new Date(dateFrom)));
    if (dateTo) conds.push(lte(customerOrdersTable.createdAt, new Date(dateTo)));
    const where = and(...conds);

    const orders = await db.select().from(customerOrdersTable).where(where);
    const revenue = orders.reduce((s, o) => s + Number(o.totalRevenue || 0), 0);
    const cost = orders.reduce((s, o) => s + Number(o.totalCost || 0), 0);
    const gross = revenue - cost;
    const margin = revenue > 0 ? (gross / revenue) * 100 : 0;

    const payConds: any[] = [isNull(paymentsTable.deletedAt)];
    if (dateFrom) payConds.push(gte(paymentsTable.createdAt, new Date(dateFrom)));
    if (dateTo) payConds.push(lte(paymentsTable.createdAt, new Date(dateTo)));
    const payments = await db.select().from(paymentsTable).where(and(...payConds));
    const income = payments.filter(p => p.type === "income").reduce((s, p) => s + Number(p.totalAmount), 0);
    const expense = payments.filter(p => p.type === "expense").reduce((s, p) => s + Number(p.totalAmount), 0);

    res.json({ revenue, cost, gross, margin: Math.round(margin * 100) / 100, orders: orders.length, income, expense, net: income - expense });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Manager salary report ──────────────────────────────────────────────
router.get("/reports/salary", requireAuth, async (req, res) => {
  const { dateFrom, dateTo } = req.query as Record<string, string>;
  try {
    const managers = await db.select().from(usersTable).where(eq(usersTable.role, "manager"));
    const results = [];
    for (const m of managers) {
      const conds: any[] = [eq(customerOrdersTable.managerId, m.id), isNull(customerOrdersTable.deletedAt)];
      if (dateFrom) conds.push(gte(customerOrdersTable.createdAt, new Date(dateFrom)));
      if (dateTo) conds.push(lte(customerOrdersTable.createdAt, new Date(dateTo)));
      const [stats] = await db.select({
        revenue: sql<number>`coalesce(sum(total_revenue::numeric), 0)`,
        profit: sql<number>`coalesce(sum((total_revenue::numeric - total_cost::numeric)), 0)`,
        count: sql<number>`count(*)`,
      }).from(customerOrdersTable).where(and(...conds));
      const salaryPercent = Number(m.salaryPercent || 0);
      const salary = (Number(stats.profit) * salaryPercent) / 100;
      results.push({
        manager: { id: m.id, name: m.name, email: m.email, salaryPercent: m.salaryPercent },
        revenue: Number(stats.revenue), profit: Number(stats.profit),
        orders: Number(stats.count), salary,
      });
    }
    res.json(results);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Stock report ──────────────────────────────────────────────
router.get("/reports/stock", requireAuth, async (req, res) => {
  try {
    const rows = await db.select({
      product: productsTable,
      stockLevel: stockLevelsTable,
    }).from(stockLevelsTable)
      .leftJoin(productsTable, eq(stockLevelsTable.productId, productsTable.id))
      .where(isNull(productsTable.deletedAt))
      .orderBy(productsTable.name);
    const totalCost = rows.reduce((s, r) => s + Number(r.stockLevel.quantity) * Number(r.product?.costPrice || 0), 0);
    const totalRetail = rows.reduce((s, r) => s + Number(r.stockLevel.quantity) * Number(r.product?.retailPrice || 0), 0);
    res.json({
      positions: rows.map(r => ({
        product: r.product,
        quantity: r.stockLevel.quantity,
        costValue: Number(r.stockLevel.quantity) * Number(r.product?.costPrice || 0),
        retailValue: Number(r.stockLevel.quantity) * Number(r.product?.retailPrice || 0),
      })),
      totalCost, totalRetail,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Top products ──────────────────────────────────────────────
router.get("/reports/top-products", requireAuth, async (req, res) => {
  const { dateFrom, dateTo, limit = "20" } = req.query as Record<string, string>;
  try {
    const rows = await db.execute(sql`
      SELECT 
        p.id, p.article, p.brand, p.name,
        SUM(oi.quantity::numeric) as qty,
        SUM(oi.retail_price::numeric * oi.quantity::numeric) as revenue,
        SUM(oi.cost_price::numeric * oi.quantity::numeric) as cost,
        SUM((oi.retail_price::numeric - COALESCE(oi.cost_price::numeric, 0)) * oi.quantity::numeric) as profit
      FROM customer_order_items oi
      JOIN products p ON oi.product_id = p.id
      JOIN customer_orders o ON oi.order_id = o.id
      WHERE oi.status = 'realized'
        ${dateFrom ? sql`AND o.created_at >= ${new Date(dateFrom)}` : sql``}
        ${dateTo ? sql`AND o.created_at <= ${new Date(dateTo)}` : sql``}
      GROUP BY p.id, p.article, p.brand, p.name
      ORDER BY revenue DESC
      LIMIT ${parseInt(limit)}
    `);
    res.json(rows.rows);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
