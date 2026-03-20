import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { db } from "@workspace/db";
import {
  productsTable, stockLevelsTable, stockMovementsTable, warehousesTable, unitsTable,
  receiptsTable, receiptItemsTable, customerOrderItemsTable, customerOrdersTable,
  trashItemsTable, suppliersTable,
} from "@workspace/db/schema";
import { eq, ilike, sql, and, isNull, or, desc, ne, notInArray, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const upload = multer({ storage: multer.memoryStorage() });

async function findOrCreateProduct(nameSnapshot: string, articleSnapshot?: string, brandSnapshot?: string, createdBy?: number): Promise<number | null> {
  if (!nameSnapshot?.trim()) return null;
  const article = articleSnapshot?.trim().toUpperCase() || null;
  const name = nameSnapshot.trim();
  if (article) {
    const [active] = await db.select({ id: productsTable.id }).from(productsTable)
      .where(and(ilike(productsTable.article, article), isNull(productsTable.deletedAt)));
    if (active) return active.id;
    const [deleted] = await db.select({ id: productsTable.id }).from(productsTable)
      .where(ilike(productsTable.article, article));
    if (deleted) {
      await db.update(productsTable).set({ deletedAt: null, updatedAt: new Date() }).where(eq(productsTable.id, deleted.id));
      return deleted.id;
    }
  }
  const [byName] = await db.select({ id: productsTable.id }).from(productsTable)
    .where(and(ilike(productsTable.name, name), isNull(productsTable.deletedAt)));
  if (byName) return byName.id;
  const [byNameDeleted] = await db.select({ id: productsTable.id }).from(productsTable)
    .where(ilike(productsTable.name, name));
  if (byNameDeleted) {
    await db.update(productsTable).set({ deletedAt: null, updatedAt: new Date() }).where(eq(productsTable.id, byNameDeleted.id));
    return byNameDeleted.id;
  }
  const [created] = await db.insert(productsTable).values({
    name, article, brand: brandSnapshot?.trim() || null,
    createdBy: createdBy || null,
  }).returning({ id: productsTable.id });
  return created.id;
}

const router = Router();

function nextNumber(prefix: string) {
  const now = new Date();
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, "0"), d = String(now.getDate()).padStart(2, "0");
  return `${prefix}-${y}${m}${d}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
}

// ── Warehouses ──────────────────────────────────────────────
router.get("/warehouses", requireAuth, async (req, res) => {
  const all = req.query.all === "1";
  try {
    const conds = all ? [] : [eq(warehousesTable.isActive, true)];
    res.json(await db.select().from(warehousesTable).where(conds.length ? and(...conds) : undefined).orderBy(warehousesTable.name));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/warehouses", requireAuth, async (req, res) => {
  const { name, address, organizationId } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: "Название обязательно" });
  try {
    const [w] = await db.insert(warehousesTable).values({ name, address: address || null, organizationId: organizationId || null }).returning();
    res.status(201).json(w);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/warehouses/:id/set-default", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.update(warehousesTable).set({ isDefault: false });
    const [w] = await db.update(warehousesTable).set({ isDefault: true }).where(eq(warehousesTable.id, id)).returning();
    res.json(w);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/warehouses/:id", requireAuth, async (req, res) => {
  const { name, address, organizationId, isActive } = req.body;
  try {
    const [w] = await db.update(warehousesTable)
      .set({ name, address: address || null, organizationId: organizationId || null, isActive: isActive !== undefined ? isActive : true })
      .where(eq(warehousesTable.id, parseInt(req.params.id))).returning();
    res.json(w);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/warehouses/:id", requireAuth, async (req, res) => {
  try {
    await db.update(warehousesTable).set({ isActive: false }).where(eq(warehousesTable.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Units ──────────────────────────────────────────────
router.get("/units", requireAuth, async (_req, res) => {
  try { res.json(await db.select().from(unitsTable).orderBy(unitsTable.name)); }
  catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/units", requireAuth, async (req, res) => {
  const { name, shortName, isDefault } = req.body;
  if (!name?.trim() || !shortName?.trim()) return res.status(400).json({ error: "Название и сокращение обязательны" });
  try {
    if (isDefault) await db.update(unitsTable).set({ isDefault: false });
    const [u] = await db.insert(unitsTable).values({ name, shortName, isDefault: !!isDefault }).returning();
    res.status(201).json(u);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/units/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, shortName, isDefault } = req.body;
  try {
    if (isDefault) await db.update(unitsTable).set({ isDefault: false });
    const [u] = await db.update(unitsTable).set({ name, shortName, ...(isDefault !== undefined ? { isDefault: !!isDefault } : {}) }).where(eq(unitsTable.id, id)).returning();
    res.json(u);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/units/:id/set-default", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.update(unitsTable).set({ isDefault: false });
    const [u] = await db.update(unitsTable).set({ isDefault: true }).where(eq(unitsTable.id, id)).returning();
    res.json(u);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/units/:id", requireAuth, async (req, res) => {
  try {
    await db.delete(unitsTable).where(eq(unitsTable.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Products ──────────────────────────────────────────────
router.get("/products", requireAuth, async (req, res) => {
  const { search, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const conds: any[] = [isNull(productsTable.deletedAt)];
    if (search) conds.push(or(
      ilike(productsTable.name, `%${search}%`),
      ilike(productsTable.article, `%${search}%`),
      ilike(productsTable.brand, `%${search}%`),
    ));
    const where = and(...conds);
    const [total] = await db.select({ count: sql<number>`count(*)` }).from(productsTable).where(where);
    const products = await db.select({
      product: productsTable,
      unitName: unitsTable.shortName,
      totalStock: sql<number>`COALESCE((SELECT SUM(sl.quantity) FROM stock_levels sl WHERE sl.product_id = ${productsTable.id}), 0)`,
      inOrders: sql<number>`COALESCE((SELECT SUM(coi.quantity) FROM customer_order_items coi JOIN customer_orders co ON co.id = coi.order_id WHERE coi.product_id = ${productsTable.id} AND coi.status = 'pending' AND co.status NOT IN ('issued','cancelled','return') AND co.deleted_at IS NULL), 0)`,
      markup: sql<number | null>`CASE WHEN ${productsTable.costPrice}::numeric > 0 THEN ROUND((${productsTable.retailPrice}::numeric - ${productsTable.costPrice}::numeric) / ${productsTable.costPrice}::numeric * 100, 1) ELSE NULL END`,
    }).from(productsTable)
      .leftJoin(unitsTable, eq(productsTable.unitId, unitsTable.id))
      .where(where)
      .orderBy(productsTable.name)
      .limit(limitNum).offset(offset);
    res.json({
      data: products.map(r => ({ ...r.product, unitName: r.unitName, totalStock: Number(r.totalStock), inOrders: Number(r.inOrders), markup: r.markup })),
      total: Number(total.count), page: pageNum, limit: limitNum,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/products", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { article, brand, name, unitId, description, retailPrice, costPrice, receiveToWarehouse, receiveWarehouseId, receiveQuantity, receiveCostPrice } = req.body;
  try {
    // Check for duplicate article before insert
    const cleanArticle = article?.trim().toUpperCase() || null;
    if (cleanArticle) {
      const [existing] = await db.select({ id: productsTable.id }).from(productsTable)
        .where(and(ilike(productsTable.article, cleanArticle), isNull(productsTable.deletedAt)));
      if (existing) return res.status(409).json({ error: `Товар с артикулом «${cleanArticle}» уже существует` });
    }
    const [product] = await db.insert(productsTable).values({
      article: cleanArticle, brand, name, unitId, description,
      retailPrice: retailPrice ? String(retailPrice) : null,
      costPrice: costPrice ? String(costPrice) : null,
      createdBy: user.id,
    }).returning();

    if (receiveToWarehouse && receiveWarehouseId && receiveQuantity > 0) {
      const qty = Number(receiveQuantity);
      const costP = receiveCostPrice ? String(receiveCostPrice) : null;
      const [level] = await db.select().from(stockLevelsTable)
        .where(and(eq(stockLevelsTable.productId, product.id), eq(stockLevelsTable.warehouseId, receiveWarehouseId)));
      if (level) {
        const after = Number(level.quantity) + qty;
        await db.update(stockLevelsTable).set({ quantity: String(after) })
          .where(and(eq(stockLevelsTable.productId, product.id), eq(stockLevelsTable.warehouseId, receiveWarehouseId)));
        await db.insert(stockMovementsTable).values({
          productId: product.id, warehouseId: receiveWarehouseId, type: "receipt",
          quantity: String(qty), quantityBefore: level.quantity, quantityAfter: String(after),
          documentType: "product_create", notes: `Начальный приход товара "${name}"`, createdBy: user.id,
        });
      } else {
        await db.insert(stockLevelsTable).values({ productId: product.id, warehouseId: receiveWarehouseId, quantity: String(qty), reserved: "0" });
        await db.insert(stockMovementsTable).values({
          productId: product.id, warehouseId: receiveWarehouseId, type: "receipt",
          quantity: String(qty), quantityBefore: "0", quantityAfter: String(qty),
          documentType: "product_create", notes: `Начальный приход товара "${name}"`, createdBy: user.id,
        });
      }
      if (costP) {
        await db.update(productsTable).set({ costPrice: costP }).where(eq(productsTable.id, product.id));
        product.costPrice = costP;
      }
    }

    res.status(201).json(product);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/products/template", requireAuth, (_req, res) => {
  const ws = XLSX.utils.aoa_to_sheet([
    ["Артикул", "Бренд", "Название *", "Единица (шт/кг/л/м/упак)", "Цена продажи (руб)", "Себестоимость (руб)", "Описание"],
    ["FI-001-045", "Bosch", "Фильтр масляный", "шт", "850.00", "420.00", "Фильтр масляный для Bosch"],
    ["BP-002", "TRW", "Тормозные колодки", "комплект", "2500.00", "1200.00", ""],
  ]);
  ws["!cols"] = [{ wch: 16 }, { wch: 14 }, { wch: 28 }, { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 30 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Товары");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Disposition", 'attachment; filename="products_template.xlsx"');
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.send(buf);
});

router.get("/products/export", requireAuth, async (_req, res) => {
  try {
    const products = await db.select({
      product: productsTable, unitName: unitsTable.shortName,
    }).from(productsTable)
      .leftJoin(unitsTable, eq(productsTable.unitId, unitsTable.id))
      .where(isNull(productsTable.deletedAt))
      .orderBy(productsTable.name);
    const rows = products.map(r => {
      const p = r.product;
      return [p.article || "", p.brand || "", p.name, r.unitName || "шт", p.retailPrice || "", p.costPrice || "", p.description || "", p.importedAt ? "Да" : "Нет"];
    });
    const ws = XLSX.utils.aoa_to_sheet([
      ["Артикул", "Бренд", "Название", "Единица", "Цена продажи", "Себестоимость", "Описание", "Импортирован"],
      ...rows,
    ]);
    ws["!cols"] = [{ wch: 16 }, { wch: 14 }, { wch: 28 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 30 }, { wch: 13 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Товары");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Disposition", 'attachment; filename="products_export.xlsx"');
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(buf);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/products/import", requireAuth, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Файл не загружен" });
  try {
    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
    if (rows.length < 2) return res.status(400).json({ error: "Файл пустой" });
    const user = (req as any).currentUser;
    const now = new Date();
    const units = await db.select().from(unitsTable);
    let created = 0, skipped = 0;
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const name = String(row[2] || "").trim();
      if (!name) { skipped++; continue; }
      const article = String(row[0] || "").trim() || null;
      const brand = String(row[1] || "").trim() || null;
      const unitNameRaw = String(row[3] || "").trim().toLowerCase();
      const unit = units.find(u => u.shortName?.toLowerCase() === unitNameRaw || u.name?.toLowerCase() === unitNameRaw);
      const retailPrice = parseFloat(String(row[4] || "")) || null;
      const costPrice = parseFloat(String(row[5] || "")) || null;
      const description = String(row[6] || "").trim() || null;
      await db.insert(productsTable).values({
        article, brand, name, unitId: unit?.id ?? null,
        retailPrice: retailPrice ? String(retailPrice) : null,
        costPrice: costPrice ? String(costPrice) : null,
        description, createdBy: user.id, importedAt: now,
      });
      created++;
    }
    res.json({ success: true, created, skipped });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/products/bulk", requireAuth, requireRole("admin"), async (req, res) => {
  const { ids } = req.body as { ids: number[] };
  const user = (req as any).currentUser;
  if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: "ids required" });
  try {
    const products = await db.select().from(productsTable).where(inArray(productsTable.id, ids));
    if (products.length) {
      await db.insert(trashItemsTable).values(products.map(p => ({
        entityType: "product" as const,
        entityId: p.id,
        entityNumber: p.article || String(p.id),
        entityName: p.name,
        entityData: p as any,
        deletedBy: user?.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      })));
    }
    await db.update(productsTable).set({ deletedAt: new Date() }).where(inArray(productsTable.id, ids));
    res.json({ success: true, deleted: ids.length });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/products/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [product] = await db.select({ product: productsTable, unitName: unitsTable.shortName })
      .from(productsTable).leftJoin(unitsTable, eq(productsTable.unitId, unitsTable.id))
      .where(eq(productsTable.id, id));
    if (!product) return res.status(404).json({ error: "Not found" });
    const stockLevels = await db.select({
      stock: stockLevelsTable, warehouseName: warehousesTable.name,
    }).from(stockLevelsTable)
      .leftJoin(warehousesTable, eq(stockLevelsTable.warehouseId, warehousesTable.id))
      .where(eq(stockLevelsTable.productId, id));
    const movements = await db.select().from(stockMovementsTable)
      .where(eq(stockMovementsTable.productId, id))
      .orderBy(desc(stockMovementsTable.createdAt)).limit(30);
    res.json({
      ...product.product, unitName: product.unitName,
      stockLevels: stockLevels.map(r => ({ ...r.stock, warehouseName: r.warehouseName })),
      movements,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/products/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [product] = await db.select({
      product: productsTable,
      unitName: unitsTable.name,
    }).from(productsTable)
      .leftJoin(unitsTable, eq(productsTable.unitId, unitsTable.id))
      .where(and(eq(productsTable.id, id), isNull(productsTable.deletedAt)));
    if (!product) return res.status(404).json({ error: "Товар не найден" });

    const stockLevels = await db.select({
      level: stockLevelsTable,
      warehouseName: warehousesTable.name,
    }).from(stockLevelsTable)
      .leftJoin(warehousesTable, eq(stockLevelsTable.warehouseId, warehousesTable.id))
      .where(eq(stockLevelsTable.productId, id));

    const movements = await db.select({
      movement: stockMovementsTable,
      warehouseName: warehousesTable.name,
    }).from(stockMovementsTable)
      .leftJoin(warehousesTable, eq(stockMovementsTable.warehouseId, warehousesTable.id))
      .where(eq(stockMovementsTable.productId, id))
      .orderBy(desc(stockMovementsTable.createdAt)).limit(20);

    const orderRows = await db.select({
      orderId: customerOrdersTable.id, orderNumber: customerOrdersTable.number, orderStatus: customerOrdersTable.status,
      quantity: customerOrderItemsTable.quantity, price: customerOrderItemsTable.price,
    }).from(customerOrderItemsTable)
      .innerJoin(customerOrdersTable, eq(customerOrderItemsTable.orderId, customerOrdersTable.id))
      .where(and(eq(customerOrderItemsTable.productId, id), isNull(customerOrdersTable.deletedAt)));

    const receiptRows = await db.select({
      receiptId: receiptsTable.id, receiptNumber: receiptsTable.number, receiptStatus: receiptsTable.status,
      quantity: receiptItemsTable.quantity, costPrice: receiptItemsTable.costPrice,
    }).from(receiptItemsTable)
      .innerJoin(receiptsTable, eq(receiptItemsTable.receiptId, receiptsTable.id))
      .where(and(eq(receiptItemsTable.productId, id), isNull(receiptsTable.deletedAt)));

    res.json({
      ...product.product,
      unitName: product.unitName,
      stockLevels: stockLevels.map(s => ({ ...s.level, warehouseName: s.warehouseName })),
      movements: movements.map(m => ({ ...m.movement, warehouseName: m.warehouseName })),
      orders: orderRows,
      receipts: receiptRows,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/products/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { article, brand, name, unitId, description, retailPrice, costPrice } = req.body;
  try {
    const cleanArticle = article?.trim().toUpperCase() || null;
    if (cleanArticle) {
      const [existing] = await db.select({ id: productsTable.id }).from(productsTable)
        .where(and(ilike(productsTable.article, cleanArticle), isNull(productsTable.deletedAt), ne(productsTable.id, id)));
      if (existing) return res.status(409).json({ error: `Товар с артикулом «${cleanArticle}» уже существует` });
    }
    const [product] = await db.update(productsTable)
      .set({ article: cleanArticle, brand, name, unitId, description, retailPrice: retailPrice ? String(retailPrice) : null, costPrice: costPrice ? String(costPrice) : null, updatedAt: new Date() })
      .where(eq(productsTable.id, id)).returning();
    res.json(product);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/products/:id/linked-documents", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const orderRows = await db.select({
      orderId: customerOrdersTable.id, orderNumber: customerOrdersTable.number, orderStatus: customerOrdersTable.status,
    }).from(customerOrderItemsTable)
      .innerJoin(customerOrdersTable, eq(customerOrderItemsTable.orderId, customerOrdersTable.id))
      .where(and(eq(customerOrderItemsTable.productId, id), isNull(customerOrdersTable.deletedAt)));
    const seen = new Set<number>();
    const orders = orderRows.filter(r => { if (seen.has(r.orderId)) return false; seen.add(r.orderId); return true; })
      .map(r => ({ id: r.orderId, number: r.orderNumber, status: r.orderStatus }));

    const receiptRows = await db.select({
      receiptId: receiptsTable.id, receiptNumber: receiptsTable.number, receiptStatus: receiptsTable.status,
    }).from(receiptItemsTable)
      .innerJoin(receiptsTable, eq(receiptItemsTable.receiptId, receiptsTable.id))
      .where(and(eq(receiptItemsTable.productId, id), isNull(receiptsTable.deletedAt)));
    const seenR = new Set<number>();
    const receipts = receiptRows.filter(r => { if (seenR.has(r.receiptId)) return false; seenR.add(r.receiptId); return true; })
      .map(r => ({ id: r.receiptId, number: r.receiptNumber, status: r.receiptStatus }));

    res.json({ orders, receipts });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/products/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  try {
    const id = parseInt(req.params.id);
    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, id));
    if (product) {
      await db.insert(trashItemsTable).values({
        entityType: "product",
        entityId: id,
        entityNumber: product.article || String(id),
        entityName: product.name || "Товар",
        entityData: product as any,
        deletedBy: user?.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
    }
    await db.update(productsTable).set({ deletedAt: new Date() }).where(eq(productsTable.id, id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Stock ──────────────────────────────────────────────
router.get("/stock", requireAuth, async (req, res) => {
  const { warehouseId } = req.query as Record<string, string>;
  try {
    const conds: any[] = [isNull(productsTable.deletedAt)];
    if (warehouseId) conds.push(eq(stockLevelsTable.warehouseId, parseInt(warehouseId)));
    const rows = await db.select({
      stockLevel: stockLevelsTable,
      product: productsTable,
      unitName: unitsTable.shortName,
      warehouseName: warehousesTable.name,
    }).from(stockLevelsTable)
      .leftJoin(productsTable, eq(stockLevelsTable.productId, productsTable.id))
      .leftJoin(unitsTable, eq(productsTable.unitId, unitsTable.id))
      .leftJoin(warehousesTable, eq(stockLevelsTable.warehouseId, warehousesTable.id))
      .where(and(...conds))
      .orderBy(productsTable.name);
    res.json(rows.map(r => ({
      id: r.stockLevel.id,
      productId: r.stockLevel.productId,
      warehouseId: r.stockLevel.warehouseId,
      quantity: r.stockLevel.quantity,
      reserved: r.stockLevel.reserved,
      warehouseName: r.warehouseName,
      product: { ...r.product, unitName: r.unitName },
    })));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Stock Delete ──────────────────────────────────────────────
router.delete("/stock/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [level] = await db.select().from(stockLevelsTable).where(eq(stockLevelsTable.id, id));
    if (!level) return res.status(404).json({ error: "Запись не найдена" });
    const qty = Number(level.quantity);
    if (qty > 0) {
      await db.insert(stockMovementsTable).values({
        productId: level.productId!, warehouseId: level.warehouseId!, type: "writeoff",
        quantity: String(-qty), reason: "Ручное удаление остатка", createdBy: (req as any).userId,
      });
    }
    await db.delete(stockLevelsTable).where(eq(stockLevelsTable.id, id));
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Receipts helpers ──────────────────────────────────────────────
async function applyReceiptStock(receiptId: number, userId: number) {
  const [receipt] = await db.select().from(receiptsTable).where(eq(receiptsTable.id, receiptId));
  if (!receipt) return;
  const items = await db.select().from(receiptItemsTable).where(eq(receiptItemsTable.receiptId, receiptId));
  for (const item of items) {
    if (item.productId && receipt.warehouseId) {
      const [level] = await db.select().from(stockLevelsTable)
        .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, receipt.warehouseId)));
      const before = Number(level?.quantity || 0);
      const after = before + Number(item.quantity);
      if (level) {
        await db.update(stockLevelsTable).set({ quantity: String(after) })
          .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, receipt.warehouseId)));
      } else {
        await db.insert(stockLevelsTable).values({ productId: item.productId, warehouseId: receipt.warehouseId, quantity: item.quantity, reserved: "0" });
      }
      await db.insert(stockMovementsTable).values({
        productId: item.productId, warehouseId: receipt.warehouseId, type: "receipt",
        quantity: item.quantity, quantityBefore: String(before), quantityAfter: String(after),
        documentType: "receipt", documentId: receiptId,
        notes: `Приход ${receipt.number}`, createdBy: userId,
      });
      // Update cost price in products catalog from receipt
      if (item.costPrice && Number(item.costPrice) > 0) {
        await db.update(productsTable)
          .set({ costPrice: String(item.costPrice), updatedAt: new Date() })
          .where(eq(productsTable.id, item.productId));
      }
    }
    if (item.productId || item.articleSnapshot) {
      const conds: any[] = [
        eq(customerOrderItemsTable.status, "pending"),
        eq(customerOrderItemsTable.supplyStatus, "pending"),
        notInArray(customerOrdersTable.status, ["cancelled", "return"]),
        isNull(customerOrdersTable.deletedAt),
      ];
      if (item.productId) {
        conds.push(eq(customerOrderItemsTable.productId, item.productId));
      } else if (item.articleSnapshot) {
        conds.push(eq(customerOrderItemsTable.articleSnapshot, item.articleSnapshot));
      }
      const matchingItems = await db.select({ id: customerOrderItemsTable.id })
        .from(customerOrderItemsTable)
        .innerJoin(customerOrdersTable, eq(customerOrderItemsTable.orderId, customerOrdersTable.id))
        .where(and(...conds));
      for (const mi of matchingItems) {
        await db.update(customerOrderItemsTable)
          .set({ costPrice: item.costPrice ? String(item.costPrice) : undefined, supplyStatus: "supplied", updatedAt: new Date() })
          .where(eq(customerOrderItemsTable.id, mi.id));
      }
    }
  }
  await db.update(receiptsTable).set({ status: "posted", updatedAt: new Date() }).where(eq(receiptsTable.id, receiptId));
}

// ── Receipts ──────────────────────────────────────────────
router.get("/receipts", requireAuth, async (req, res) => {
  const { page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const [total] = await db.select({ count: sql<number>`count(*)` }).from(receiptsTable).where(isNull(receiptsTable.deletedAt));
    const rows = await db.select({ receipt: receiptsTable, supplierName: suppliersTable.name, warehouseName: warehousesTable.name })
      .from(receiptsTable)
      .leftJoin(suppliersTable, eq(receiptsTable.supplierId, suppliersTable.id))
      .leftJoin(warehousesTable, eq(receiptsTable.warehouseId, warehousesTable.id))
      .where(isNull(receiptsTable.deletedAt))
      .orderBy(desc(receiptsTable.createdAt)).limit(limitNum).offset(offset);
    const receipts = rows.map(r => ({ ...r.receipt, supplierName: r.supplierName, warehouseName: r.warehouseName }));
    res.json({ data: receipts, total: Number(total.count), page: pageNum, limit: limitNum });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/receipts", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { supplierId, organizationId, warehouseId, comment, items = [] } = req.body;
  if (!supplierId) return res.status(400).json({ error: "Поставщик обязателен" });
  if (!warehouseId) return res.status(400).json({ error: "Склад обязателен" });
  try {
    const number = nextNumber("ПП");
    const totalCost = items.reduce((s: number, i: any) => s + Number(i.costPrice) * Number(i.quantity), 0);
    const [receipt] = await db.insert(receiptsTable).values({
      number, supplierId, organizationId, warehouseId, status: "draft",
      totalCost: String(totalCost), comment, createdBy: user.id,
    }).returning();
    if (items.length > 0) {
      const resolvedItems = await Promise.all(items.map(async (it: any) => {
        const resolvedProductId = it.productId
          ? it.productId
          : await findOrCreateProduct(it.nameSnapshot || it.name, it.articleSnapshot || it.article, it.brandSnapshot, user?.id);
        return {
          receiptId: receipt.id, productId: resolvedProductId || null,
          nameSnapshot: it.nameSnapshot || it.name,
          articleSnapshot: it.articleSnapshot || it.article,
          quantity: String(it.quantity),
          costPrice: String(it.costPrice),
          total: String(Number(it.costPrice) * Number(it.quantity)),
        };
      }));
      await db.insert(receiptItemsTable).values(resolvedItems);
    }
    // Auto-post on create
    await applyReceiptStock(receipt.id, user.id);
    res.status(201).json(await getReceiptFull(receipt.id));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/receipts/:id", requireAuth, async (req, res) => {
  try {
    const full = await getReceiptFull(parseInt(req.params.id));
    if (!full) return res.status(404).json({ error: "Not found" });
    res.json(full);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/receipts/:id/post", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const user = (req as any).currentUser;
  try {
    const [receipt] = await db.select().from(receiptsTable).where(eq(receiptsTable.id, id));
    if (!receipt) return res.status(404).json({ error: "Not found" });
    if (receipt.status === "posted") return res.status(400).json({ error: "Already posted" });
    await applyReceiptStock(id, user.id);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/receipts/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const user = (req as any).currentUser;
  const { supplierId, warehouseId, comment, items = [] } = req.body;
  try {
    const receipt = await getReceiptFull(id);
    if (!receipt) return res.status(404).json({ error: "Приход не найден" });
    if ((receipt as any).deletedAt) return res.status(400).json({ error: "Приход удалён" });

    // Reverse stock for old posted items
    if (receipt.status === "posted" && receipt.warehouseId) {
      for (const item of receipt.items) {
        if (item.productId && receipt.warehouseId) {
          const [level] = await db.select().from(stockLevelsTable)
            .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, receipt.warehouseId)));
          if (level) {
            const after = Math.max(0, Number(level.quantity) - Number(item.quantity));
            await db.update(stockLevelsTable).set({ quantity: String(after) })
              .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, receipt.warehouseId)));
          }
        }
      }
      await db.delete(stockMovementsTable)
        .where(and(eq(stockMovementsTable.documentType, "receipt"), eq(stockMovementsTable.documentId, id)));
    }

    const totalCost = items.reduce((s: number, i: any) => s + Number(i.costPrice) * Number(i.quantity), 0);
    const targetWarehouseId = warehouseId !== undefined ? (warehouseId || null) : receipt.warehouseId;

    await db.update(receiptsTable)
      .set({ supplierId: supplierId || null, warehouseId: targetWarehouseId, comment: comment || null, totalCost: String(totalCost), status: "draft", updatedAt: new Date() })
      .where(eq(receiptsTable.id, id));

    await db.delete(receiptItemsTable).where(eq(receiptItemsTable.receiptId, id));

    if (items.length > 0) {
      const resolvedItems = await Promise.all(items.map(async (it: any) => {
        const resolvedProductId = it.productId
          ? it.productId
          : await findOrCreateProduct(it.nameSnapshot || it.name, it.articleSnapshot || it.article, it.brandSnapshot, user?.id);
        return {
          receiptId: id, productId: resolvedProductId || null,
          nameSnapshot: it.nameSnapshot || it.name,
          articleSnapshot: it.articleSnapshot || it.article,
          quantity: String(it.quantity),
          costPrice: String(it.costPrice),
          total: String(Number(it.costPrice) * Number(it.quantity)),
        };
      }));
      await db.insert(receiptItemsTable).values(resolvedItems);
    }

    await applyReceiptStock(id, user.id);
    res.json(await getReceiptFull(id));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Stock movements ──────────────────────────────────────────────
router.get("/movements", requireAuth, async (req, res) => {
  const { productId, warehouseId, type, page = "1", limit = "30" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const conds: any[] = [];
    if (productId) conds.push(eq(stockMovementsTable.productId, parseInt(productId)));
    if (warehouseId) conds.push(eq(stockMovementsTable.warehouseId, parseInt(warehouseId)));
    if (type) conds.push(eq(stockMovementsTable.type, type as any));
    const where = conds.length ? and(...conds) : undefined;
    const [total] = await db.select({ count: sql<number>`count(*)` }).from(stockMovementsTable).where(where);
    const movements = await db.select({
      movement: stockMovementsTable,
      productName: productsTable.name,
      productArticle: productsTable.article,
      warehouseName: warehousesTable.name,
    }).from(stockMovementsTable)
      .leftJoin(productsTable, eq(stockMovementsTable.productId, productsTable.id))
      .leftJoin(warehousesTable, eq(stockMovementsTable.warehouseId, warehousesTable.id))
      .where(where)
      .orderBy(desc(stockMovementsTable.createdAt)).limit(limitNum).offset(offset);
    res.json({
      data: movements.map(r => ({ ...r.movement, productName: r.productName, productArticle: r.productArticle, warehouseName: r.warehouseName })),
      total: Number(total.count), page: pageNum, limit: limitNum,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/movements/all", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const result = await db.delete(stockMovementsTable);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/movements/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.delete(stockMovementsTable).where(eq(stockMovementsTable.id, id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Write-offs (Списания) ──────────────────────────────────────────────
router.get("/writeoffs", requireAuth, async (req, res) => {
  const { page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const [total] = await db.select({ count: sql<number>`count(*)` })
      .from(stockMovementsTable).where(eq(stockMovementsTable.type, "write_off" as any));
    const movements = await db.select({
      movement: stockMovementsTable,
      productName: productsTable.name,
      productArticle: productsTable.article,
      warehouseName: warehousesTable.name,
    }).from(stockMovementsTable)
      .leftJoin(productsTable, eq(stockMovementsTable.productId, productsTable.id))
      .leftJoin(warehousesTable, eq(stockMovementsTable.warehouseId, warehousesTable.id))
      .where(eq(stockMovementsTable.type, "write_off" as any))
      .orderBy(desc(stockMovementsTable.createdAt)).limit(limitNum).offset(offset);
    res.json({
      data: movements.map(r => ({ ...r.movement, productName: r.productName, productArticle: r.productArticle, warehouseName: r.warehouseName })),
      total: Number(total.count), page: pageNum, limit: limitNum,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/writeoffs", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { warehouseId, reason, items = [] } = req.body;
  if (!warehouseId) return res.status(400).json({ error: "Склад обязателен" });
  if (!items.length) return res.status(400).json({ error: "Добавьте позиции" });
  try {
    const created: any[] = [];
    for (const item of items) {
      const [level] = await db.select().from(stockLevelsTable)
        .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, warehouseId)));
      const before = Number(level?.quantity || 0);
      const qty = Number(item.quantity);
      if (qty <= 0) continue;
      if (before < qty) return res.status(400).json({ error: `Недостаточно товара на складе: id=${item.productId}, доступно: ${before}` });
      const after = before - qty;
      if (level) {
        await db.update(stockLevelsTable).set({ quantity: String(after) })
          .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, warehouseId)));
      }
      const [mov] = await db.insert(stockMovementsTable).values({
        productId: item.productId, warehouseId, type: "write_off" as any,
        quantity: String(qty), quantityBefore: String(before), quantityAfter: String(after),
        documentType: "writeoff",
        notes: reason || "Списание",
        createdBy: user.id,
      }).returning();
      created.push(mov);
    }
    res.status(201).json({ success: true, count: created.length, movements: created });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Receipts linked documents ──────────────────────────────────────────────
router.get("/receipts/:id/linked-documents", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const movements = await db.select({
      id: stockMovementsTable.id, productId: stockMovementsTable.productId, quantity: stockMovementsTable.quantity,
      productName: productsTable.name, productArticle: productsTable.article,
    }).from(stockMovementsTable)
      .leftJoin(productsTable, eq(stockMovementsTable.productId, productsTable.id))
      .where(and(eq(stockMovementsTable.documentType, "receipt"), eq(stockMovementsTable.documentId, id)));
    res.json({ movements });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Delete receipt ──────────────────────────────────────────────
router.delete("/receipts/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  // removeStockItemIds: array of receiptItem IDs whose stock should be reversed
  const { removeStockItemIds = [] }: { removeStockItemIds: number[] } = req.body || {};
  try {
    const id = parseInt(req.params.id);
    const receipt = await getReceiptFull(id);
    if (receipt) {
      await db.insert(trashItemsTable).values({
        entityType: "receipt",
        entityId: id,
        entityNumber: (receipt as any).number || String(id),
        entityName: `Приход #${(receipt as any).number || id}`,
        entityData: receipt as any,
        deletedBy: user?.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      // Reverse stock for selected items
      if (removeStockItemIds.length > 0 && receipt.status === "posted" && receipt.warehouseId) {
        const itemsToReverse = (receipt.items || []).filter((i: any) => removeStockItemIds.includes(i.id));
        for (const item of itemsToReverse) {
          if (item.productId) {
            await db.execute(sql`
              UPDATE stock_levels
              SET quantity = GREATEST(0, quantity - ${Number(item.quantity)})
              WHERE product_id = ${item.productId} AND warehouse_id = ${receipt.warehouseId}
            `);
            // Remove the corresponding stock movement
            await db.delete(stockMovementsTable).where(
              and(
                eq(stockMovementsTable.documentType, "receipt"),
                eq(stockMovementsTable.documentId, id),
                eq(stockMovementsTable.productId, item.productId)
              )
            );
          }
        }
      }
    }
    await db.update(receiptsTable).set({ deletedAt: new Date() }).where(eq(receiptsTable.id, id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/writeoffs/:id/linked-documents", requireAuth, async (_req, res) => {
  res.json({});
});

// ── Delete writeoff (stock movement) ──────────────────────────────────────────────
router.delete("/writeoffs/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  try {
    const id = parseInt(req.params.id);
    const [mov] = await db.select().from(stockMovementsTable).where(eq(stockMovementsTable.id, id));
    if (mov) {
      await db.insert(trashItemsTable).values({
        entityType: "writeoff",
        entityId: id,
        entityNumber: String(id),
        entityName: `Списание #${id}`,
        entityData: mov as any,
        deletedBy: user?.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
    }
    await db.delete(stockMovementsTable).where(eq(stockMovementsTable.id, id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

async function getReceiptFull(id: number) {
  const [receipt] = await db.select().from(receiptsTable).where(eq(receiptsTable.id, id));
  if (!receipt) return null;
  const items = await db.select({
    item: receiptItemsTable, productName: productsTable.name, productArticle: productsTable.article,
  }).from(receiptItemsTable)
    .leftJoin(productsTable, eq(receiptItemsTable.productId, productsTable.id))
    .where(eq(receiptItemsTable.receiptId, id));
  return { ...receipt, items: items.map(r => ({ ...r.item, productName: r.productName, productArticle: r.productArticle })) };
}

export default router;
