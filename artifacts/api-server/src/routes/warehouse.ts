import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { productsTable, suppliersTable, stockMovementsTable } from "@workspace/db/schema";
import { eq, ilike, sql, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router: IRouter = Router();

router.get("/warehouse/products", requireAuth, async (req, res) => {
  const { search, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;

  try {
    const conditions = search ? [ilike(productsTable.name, `%${search}%`)] : [];

    const [totalResult] = await db.select({ count: sql<number>`count(*)` })
      .from(productsTable)
      .where(conditions.length ? and(...conditions) : undefined);

    const rows = await db
      .select({
        product: productsTable,
        supplierName: suppliersTable.name,
      })
      .from(productsTable)
      .leftJoin(suppliersTable, eq(productsTable.supplierId, suppliersTable.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .limit(limitNum)
      .offset(offset);

    const products = rows.map(r => ({ ...r.product, supplierName: r.supplierName }));
    res.json({ data: products, total: Number(totalResult.count), page: pageNum, limit: limitNum });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/warehouse/products", requireAuth, async (req, res) => {
  const { name, sku, barcode, category, price, costPrice, stock, minStock, unit, description, supplierId } = req.body;
  try {
    const [product] = await db.insert(productsTable).values({
      name, sku, barcode, category, price: String(price), costPrice: costPrice ? String(costPrice) : null,
      stock: String(stock || 0), minStock: minStock ? String(minStock) : "0",
      unit, description, supplierId,
    }).returning();
    res.status(201).json(product);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/warehouse/products/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [row] = await db
      .select({ product: productsTable, supplierName: suppliersTable.name })
      .from(productsTable)
      .leftJoin(suppliersTable, eq(productsTable.supplierId, suppliersTable.id))
      .where(eq(productsTable.id, id));
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row.product, supplierName: row.supplierName });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/warehouse/products/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, sku, barcode, category, price, costPrice, stock, minStock, unit, description, supplierId } = req.body;
  try {
    const [updated] = await db.update(productsTable).set({
      name, sku, barcode, category, price: price !== undefined ? String(price) : undefined,
      costPrice: costPrice !== undefined ? String(costPrice) : undefined,
      stock: stock !== undefined ? String(stock) : undefined,
      minStock: minStock !== undefined ? String(minStock) : undefined,
      unit, description, supplierId, updatedAt: new Date(),
    }).where(eq(productsTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/warehouse/products/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.delete(productsTable).where(eq(productsTable.id, id));
    res.json({ success: true, message: "Deleted" });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/warehouse/stock-movements", requireAuth, async (req, res) => {
  const { productId, type } = req.query as Record<string, string>;
  try {
    const conditions = [];
    if (productId) conditions.push(eq(stockMovementsTable.productId, parseInt(productId)));
    if (type) conditions.push(eq(stockMovementsTable.type, type as any));

    const rows = await db
      .select({
        movement: stockMovementsTable,
        productName: productsTable.name,
      })
      .from(stockMovementsTable)
      .leftJoin(productsTable, eq(stockMovementsTable.productId, productsTable.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(sql`${stockMovementsTable.createdAt} DESC`);

    const movements = rows.map(r => ({ ...r.movement, productName: r.productName }));
    res.json(movements);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/warehouse/stock-movements", requireAuth, async (req, res) => {
  const { productId, type, quantity, notes } = req.body;
  const currentUser = (req as any).currentUser;
  try {
    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
    if (!product) return res.status(404).json({ error: "Product not found" });

    const prevStock = parseFloat(String(product.stock));
    let newStock: number;
    const qty = parseFloat(String(quantity));

    if (type === "receipt" || type === "transfer") {
      newStock = prevStock + qty;
    } else {
      newStock = prevStock - qty;
      if (newStock < 0) return res.status(400).json({ error: "Insufficient stock" });
    }

    await db.update(productsTable).set({ stock: String(newStock), updatedAt: new Date() }).where(eq(productsTable.id, productId));

    const [movement] = await db.insert(stockMovementsTable).values({
      productId,
      type,
      quantity: String(quantity),
      previousStock: String(prevStock),
      newStock: String(newStock),
      notes,
      createdBy: currentUser.id,
    }).returning();

    const [row] = await db.select({ movement: stockMovementsTable, productName: productsTable.name })
      .from(stockMovementsTable)
      .leftJoin(productsTable, eq(stockMovementsTable.productId, productsTable.id))
      .where(eq(stockMovementsTable.id, movement.id));

    res.status(201).json({ ...row.movement, productName: row.productName });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/warehouse/suppliers", requireAuth, async (_req, res) => {
  try {
    const suppliers = await db.select().from(suppliersTable).orderBy(suppliersTable.name);
    res.json(suppliers);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/warehouse/suppliers", requireAuth, async (req, res) => {
  const { name, contactPerson, email, phone, address, notes } = req.body;
  try {
    const [supplier] = await db.insert(suppliersTable).values({ name, contactPerson, email, phone, address, notes }).returning();
    res.status(201).json(supplier);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
