import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { salesTable, productsTable, clientsTable, dealsTable, tasksTable } from "@workspace/db/schema";
import { sql, gte, lte, and, lt, ne } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router: IRouter = Router();

function getPeriodDates(period: string): { from: Date; to: Date } {
  const now = new Date();
  const to = new Date(now);
  let from: Date;

  switch (period) {
    case "today":
      from = new Date(now);
      from.setHours(0, 0, 0, 0);
      break;
    case "week":
      from = new Date(now);
      from.setDate(now.getDate() - 7);
      break;
    case "year":
      from = new Date(now);
      from.setFullYear(now.getFullYear() - 1);
      break;
    case "month":
    default:
      from = new Date(now);
      from.setMonth(now.getMonth() - 1);
      break;
  }

  return { from, to };
}

router.get("/reports/sales-summary", requireAuth, async (req, res) => {
  const { period = "month" } = req.query as { period?: string };
  const { from, to } = getPeriodDates(period);

  try {
    const [summary] = await db.select({
      totalRevenue: sql<number>`COALESCE(SUM(CAST(${salesTable.total} AS numeric)), 0)`,
      totalSales: sql<number>`COUNT(*)`,
      averageOrder: sql<number>`COALESCE(AVG(CAST(${salesTable.total} AS numeric)), 0)`,
    }).from(salesTable)
      .where(and(gte(salesTable.createdAt, from), lte(salesTable.createdAt, to)));

    const chartData = await db.execute(sql`
      SELECT 
        TO_CHAR(created_at, 'DD.MM') as label,
        COALESCE(SUM(CAST(total AS numeric)), 0) as revenue,
        COUNT(*) as sales
      FROM sales
      WHERE created_at >= ${from} AND created_at <= ${to}
      GROUP BY TO_CHAR(created_at, 'DD.MM'), DATE(created_at)
      ORDER BY DATE(created_at) ASC
    `);

    res.json({
      period,
      totalRevenue: Number(summary.totalRevenue),
      totalSales: Number(summary.totalSales),
      averageOrder: Number(summary.averageOrder),
      revenueChange: 0,
      salesChange: 0,
      chartData: (chartData.rows as any[]).map(r => ({
        label: r.label,
        revenue: Number(r.revenue),
        sales: Number(r.sales),
      })),
    });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/reports/top-products", requireAuth, async (req, res) => {
  const { limit = "10", period = "month" } = req.query as { limit?: string; period?: string };
  const { from, to } = getPeriodDates(period);

  try {
    const result = await db.execute(sql`
      SELECT 
        item->>'productId' as product_id,
        item->>'productName' as product_name,
        SUM(CAST(item->>'quantity' AS numeric)) as quantity,
        SUM(CAST(item->>'total' AS numeric)) as revenue,
        ROW_NUMBER() OVER (ORDER BY SUM(CAST(item->>'total' AS numeric)) DESC) as rank
      FROM sales, jsonb_array_elements(items::jsonb) as item
      WHERE created_at >= ${from} AND created_at <= ${to}
      GROUP BY item->>'productId', item->>'productName'
      ORDER BY revenue DESC
      LIMIT ${parseInt(limit)}
    `);

    res.json((result.rows as any[]).map(r => ({
      productId: parseInt(r.product_id),
      productName: r.product_name,
      quantity: Number(r.quantity),
      revenue: Number(r.revenue),
      rank: Number(r.rank),
    })));
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/reports/inventory-status", requireAuth, async (_req, res) => {
  try {
    const [counts] = await db.select({
      totalProducts: sql<number>`COUNT(*)`,
      totalValue: sql<number>`COALESCE(SUM(CAST(${productsTable.stock} AS numeric) * CAST(${productsTable.costPrice} AS numeric)), 0)`,
    }).from(productsTable);

    const lowStockItems = await db.select({
      id: productsTable.id,
      name: productsTable.name,
      stock: productsTable.stock,
      minStock: productsTable.minStock,
    }).from(productsTable)
      .where(sql`CAST(${productsTable.stock} AS numeric) < CAST(${productsTable.minStock} AS numeric) AND CAST(${productsTable.minStock} AS numeric) > 0`)
      .limit(20);

    const [outOfStock] = await db.select({ count: sql<number>`COUNT(*)` })
      .from(productsTable)
      .where(sql`CAST(${productsTable.stock} AS numeric) = 0`);

    res.json({
      totalProducts: Number(counts.totalProducts),
      lowStockCount: lowStockItems.length,
      outOfStockCount: Number(outOfStock.count),
      totalValue: Number(counts.totalValue),
      lowStockItems: lowStockItems.map(i => ({
        id: i.id,
        name: i.name,
        stock: Number(i.stock),
        minStock: Number(i.minStock),
      })),
    });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/dashboard/stats", requireAuth, async (_req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [todayStats] = await db.select({
      todayRevenue: sql<number>`COALESCE(SUM(CAST(${salesTable.total} AS numeric)), 0)`,
      todaySales: sql<number>`COUNT(*)`,
    }).from(salesTable).where(gte(salesTable.createdAt, todayStart));

    const [monthStats] = await db.select({
      monthRevenue: sql<number>`COALESCE(SUM(CAST(${salesTable.total} AS numeric)), 0)`,
    }).from(salesTable).where(gte(salesTable.createdAt, monthStart));

    const [clientCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(clientsTable);
    const [dealCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(dealsTable)
      .where(sql`${dealsTable.status} IN ('new', 'negotiation')`);
    const [taskCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(tasksTable)
      .where(sql`${tasksTable.status} != 'done'`);
    const [lowStockCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(productsTable)
      .where(sql`CAST(${productsTable.stock} AS numeric) < CAST(${productsTable.minStock} AS numeric) AND CAST(${productsTable.minStock} AS numeric) > 0`);

    const recentRows = await db
      .select({ sale: salesTable, clientName: clientsTable.name })
      .from(salesTable)
      .leftJoin(clientsTable, sql`${salesTable.clientId} = ${clientsTable.id}`)
      .orderBy(sql`${salesTable.createdAt} DESC`)
      .limit(5);

    const recentSales = recentRows.map(r => ({ ...r.sale, clientName: r.clientName }));

    const topProducts = await db.execute(sql`
      SELECT 
        item->>'productId' as product_id,
        item->>'productName' as product_name,
        SUM(CAST(item->>'quantity' AS numeric)) as quantity,
        SUM(CAST(item->>'total' AS numeric)) as revenue,
        ROW_NUMBER() OVER (ORDER BY SUM(CAST(item->>'total' AS numeric)) DESC) as rank
      FROM sales, jsonb_array_elements(items::jsonb) as item
      WHERE created_at >= ${monthStart}
      GROUP BY item->>'productId', item->>'productName'
      ORDER BY revenue DESC
      LIMIT 5
    `);

    res.json({
      todayRevenue: Number(todayStats.todayRevenue),
      todaySales: Number(todayStats.todaySales),
      activeClients: Number(clientCount.count),
      activeDeals: Number(dealCount.count),
      pendingTasks: Number(taskCount.count),
      lowStockItems: Number(lowStockCount.count),
      monthRevenue: Number(monthStats.monthRevenue),
      monthRevenueChange: 0,
      recentSales,
      topProducts: (topProducts.rows as any[]).map(r => ({
        productId: parseInt(r.product_id),
        productName: r.product_name,
        quantity: Number(r.quantity),
        revenue: Number(r.revenue),
        rank: Number(r.rank),
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
