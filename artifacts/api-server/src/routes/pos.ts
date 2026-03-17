import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { salesTable, productsTable, clientsTable } from "@workspace/db/schema";
import { eq, sql, and, gte, lte } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router: IRouter = Router();

function generateReceiptNumber(): string {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  const timePart = String(now.getTime()).slice(-6);
  return `RC-${datePart}-${timePart}`;
}

router.get("/pos/sales", requireAuth, async (req, res) => {
  const { dateFrom, dateTo, page = "1" } = req.query as Record<string, string>;
  const pageNum = parseInt(page);
  const limitNum = 20;
  const offset = (pageNum - 1) * limitNum;

  try {
    const conditions = [];
    if (dateFrom) conditions.push(gte(salesTable.createdAt, new Date(dateFrom)));
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      conditions.push(lte(salesTable.createdAt, to));
    }

    const [totalResult] = await db.select({ count: sql<number>`count(*)` })
      .from(salesTable)
      .where(conditions.length ? and(...conditions) : undefined);

    const rows = await db
      .select({ sale: salesTable, clientName: clientsTable.name })
      .from(salesTable)
      .leftJoin(clientsTable, eq(salesTable.clientId, clientsTable.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(sql`${salesTable.createdAt} DESC`)
      .limit(limitNum)
      .offset(offset);

    const sales = rows.map(r => ({ ...r.sale, clientName: r.clientName }));
    res.json({ data: sales, total: Number(totalResult.count), page: pageNum, limit: limitNum });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/pos/sales", requireAuth, async (req, res) => {
  const { clientId, items, discount = 0, paymentMethod, notes } = req.body;
  const currentUser = (req as any).currentUser;

  try {
    const saleItems = [];
    let subtotal = 0;

    for (const item of items) {
      const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
      if (!product) return res.status(400).json({ error: `Product ${item.productId} not found` });

      const qty = parseFloat(String(item.quantity));
      const price = parseFloat(String(product.price));
      const itemDiscount = item.discount || 0;
      const total = qty * price * (1 - itemDiscount / 100);
      subtotal += total;

      const prevStock = parseFloat(String(product.stock));
      const newStock = prevStock - qty;
      if (newStock < 0) return res.status(400).json({ error: `Insufficient stock for ${product.name}` });

      await db.update(productsTable).set({ stock: String(newStock), updatedAt: new Date() }).where(eq(productsTable.id, item.productId));

      saleItems.push({
        productId: item.productId,
        productName: product.name,
        quantity: qty,
        price,
        discount: itemDiscount,
        total,
      });
    }

    const discountAmount = typeof discount === "number" ? discount : parseFloat(String(discount));
    const total = subtotal - discountAmount;

    const [sale] = await db.insert(salesTable).values({
      receiptNumber: generateReceiptNumber(),
      clientId: clientId || null,
      items: saleItems,
      subtotal: String(subtotal),
      discount: String(discountAmount),
      total: String(total),
      paymentMethod,
      notes,
      cashierId: currentUser.id,
    }).returning();

    if (clientId) {
      await db.execute(sql`UPDATE clients SET total_purchases = total_purchases + ${total} WHERE id = ${clientId}`);
    }

    const [row] = await db.select({ sale: salesTable, clientName: clientsTable.name })
      .from(salesTable)
      .leftJoin(clientsTable, eq(salesTable.clientId, clientsTable.id))
      .where(eq(salesTable.id, sale.id));

    res.status(201).json({ ...row.sale, clientName: row.clientName });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/pos/sales/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [row] = await db.select({ sale: salesTable, clientName: clientsTable.name })
      .from(salesTable)
      .leftJoin(clientsTable, eq(salesTable.clientId, clientsTable.id))
      .where(eq(salesTable.id, id));
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row.sale, clientName: row.clientName });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
