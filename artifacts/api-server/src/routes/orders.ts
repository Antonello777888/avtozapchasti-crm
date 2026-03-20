import { Router } from "express";
import { db } from "@workspace/db";
import {
  customerOrdersTable, customerOrderItemsTable,
  clientsTable, usersTable, organizationsTable,
  productsTable, stockLevelsTable, stockMovementsTable,
  realizationsTable, realizationItemsTable,
  returnsTable, returnItemsTable,
  paymentsTable, paymentItemsTable, financeAccountsTable,
  orderExtrasTable, supplierOrdersTable, supplierOrderItemsTable, receiptsTable,
  trashItemsTable,
} from "@workspace/db/schema";
import { eq, ilike, sql, and, desc, inArray, or, isNull } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

async function findOrCreateProduct(nameSnapshot: string, articleSnapshot?: string, brandSnapshot?: string, costPrice?: string, retailPrice?: string, createdBy?: number): Promise<number | null> {
  if (!nameSnapshot?.trim()) return null;
  const article = articleSnapshot?.trim().toUpperCase() || null;
  const name = nameSnapshot.trim();
  // 1. Try find by article (active first, then soft-deleted)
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
  // 2. Try find by name (active first, then soft-deleted)
  const [byName] = await db.select({ id: productsTable.id }).from(productsTable)
    .where(and(ilike(productsTable.name, name), isNull(productsTable.deletedAt)));
  if (byName) return byName.id;
  const [byNameDeleted] = await db.select({ id: productsTable.id }).from(productsTable)
    .where(ilike(productsTable.name, name));
  if (byNameDeleted) {
    await db.update(productsTable).set({ deletedAt: null, updatedAt: new Date() }).where(eq(productsTable.id, byNameDeleted.id));
    return byNameDeleted.id;
  }
  // 3. Create new product
  const [created] = await db.insert(productsTable).values({
    name, article, brand: brandSnapshot?.trim() || null,
    retailPrice: retailPrice ? String(retailPrice) : null,
    costPrice: costPrice ? String(costPrice) : null,
    createdBy: createdBy || null,
  }).returning({ id: productsTable.id });
  return created.id;
}

const router = Router();

function getNextNumber(prefix: string) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = String(Math.floor(Math.random() * 9000) + 1000);
  return `${prefix}-${y}${m}${d}-${rand}`;
}

async function getNextOrderNumber(): Promise<string> {
  const result = await db.execute(sql`SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM customer_orders`);
  const nextNum = (result.rows[0] as any)?.next_num ?? 1;
  return String(nextNum);
}

// ── List orders ──────────────────────────────────────────────
router.get("/orders", requireAuth, async (req, res) => {
  const { search, status, clientId, managerId, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;

  try {
    const conds: any[] = [isNull(customerOrdersTable.deletedAt)];
    if (status) conds.push(eq(customerOrdersTable.status, status as any));
    if (clientId) conds.push(eq(customerOrdersTable.clientId, parseInt(clientId)));
    if (managerId) conds.push(eq(customerOrdersTable.managerId, parseInt(managerId)));
    if (search) conds.push(or(
      ilike(customerOrdersTable.number, `%${search}%`),
      ilike(clientsTable.name, `%${search}%`),
    ));

    const where = conds.length ? and(...conds) : undefined;

    const [total] = await db
      .select({ count: sql<number>`count(*)` })
      .from(customerOrdersTable)
      .leftJoin(clientsTable, eq(customerOrdersTable.clientId, clientsTable.id))
      .where(where);

    const rows = await db
      .select({
        order: customerOrdersTable,
        clientName: clientsTable.name,
        managerName: usersTable.name,
      })
      .from(customerOrdersTable)
      .leftJoin(clientsTable, eq(customerOrdersTable.clientId, clientsTable.id))
      .leftJoin(usersTable, eq(customerOrdersTable.managerId, usersTable.id))
      .where(where)
      .orderBy(desc(customerOrdersTable.createdAt))
      .limit(limitNum)
      .offset(offset);

    res.json({
      data: rows.map(r => ({ ...r.order, clientName: r.clientName, managerName: r.managerName })),
      total: Number(total.count),
      page: pageNum,
      limit: limitNum,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Create order ──────────────────────────────────────────────
router.post("/orders", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { clientId, organizationId, managerId, comment, internalNote, items = [] } = req.body;
  if (!clientId) {
    return res.status(400).json({ error: "Bad request", message: "Необходимо выбрать клиента" });
  }
  try {
    const number = await getNextOrderNumber();
    const [order] = await db.insert(customerOrdersTable).values({
      number,
      clientId: clientId,
      organizationId: organizationId || null,
      managerId: managerId || user.id,
      status: "new",
      comment,
      internalNote,
      createdBy: user.id,
    }).returning();

    if (items.length > 0) {
      await db.insert(customerOrderItemsTable).values(
        items.map((it: any) => ({
          orderId: order.id,
          productId: it.productId || null,
          articleSnapshot: it.articleSnapshot || it.article,
          brandSnapshot: it.brandSnapshot || it.brand,
          nameSnapshot: it.nameSnapshot || it.name,
          quantity: String(it.quantity),
          retailPrice: String(it.retailPrice),
          costPrice: it.costPrice ? String(it.costPrice) : null,
          supplyStatus: "pending",
          status: "pending",
          notes: it.notes,
        }))
      );
      // Update order total
      const totalRevenue = items.reduce((s: number, i: any) => s + Number(i.retailPrice) * Number(i.quantity), 0);
      await db.update(customerOrdersTable).set({ totalRevenue: String(totalRevenue) }).where(eq(customerOrdersTable.id, order.id));
    }

    const full = await getOrderFull(order.id);
    res.status(201).json(full);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Get order detail ──────────────────────────────────────────────
router.get("/orders/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const full = await getOrderFull(id);
    if (!full) return res.status(404).json({ error: "Not found" });
    res.json(full);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Update order ──────────────────────────────────────────────
router.put("/orders/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { status, comment, internalNote, clientId, managerId, organizationId } = req.body;
  try {
    await db.update(customerOrdersTable)
      .set({ status, comment, internalNote, clientId, managerId, organizationId, updatedAt: new Date() })
      .where(eq(customerOrdersTable.id, id));
    const full = await getOrderFull(id);
    res.json(full);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Add item to order ──────────────────────────────────────────────
router.post("/orders/:id/items", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  const user = (req as any).currentUser;
  const { productId, articleSnapshot, brandSnapshot, nameSnapshot, quantity, retailPrice, costPrice, notes } = req.body;
  try {
    // Auto-create product in catalog if not linked yet
    const resolvedProductId = productId
      ? productId
      : await findOrCreateProduct(nameSnapshot, articleSnapshot, brandSnapshot, costPrice, retailPrice, user?.id);

    const [item] = await db.insert(customerOrderItemsTable).values({
      orderId, productId: resolvedProductId || null,
      articleSnapshot, brandSnapshot, nameSnapshot,
      quantity: String(quantity), retailPrice: String(retailPrice),
      costPrice: costPrice ? String(costPrice) : null,
      notes, supplyStatus: "pending", status: "pending",
    }).returning();
    await recalcOrderTotals(orderId);
    res.status(201).json(item);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Update item ──────────────────────────────────────────────
router.put("/orders/:id/items/:itemId", requireAuth, async (req, res) => {
  const itemId = parseInt(req.params.itemId);
  const { quantity, retailPrice, costPrice, notes, warehouseId } = req.body;
  try {
    const [item] = await db.update(customerOrderItemsTable)
      .set({ quantity: String(quantity), retailPrice: String(retailPrice), costPrice: costPrice ? String(costPrice) : null, notes, warehouseId: warehouseId || null, updatedAt: new Date() })
      .where(eq(customerOrderItemsTable.id, itemId))
      .returning();
    await recalcOrderTotals(parseInt(req.params.id));
    res.json(item);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Delete item ──────────────────────────────────────────────
router.delete("/orders/:id/items/:itemId", requireAuth, async (req, res) => {
  const itemId = parseInt(req.params.itemId);
  const orderId = parseInt(req.params.id);
  try {
    await db.delete(customerOrderItemsTable).where(eq(customerOrderItemsTable.id, itemId));
    await recalcOrderTotals(orderId);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Realize order (write off from stock) ──────────────────────────────────────────────
router.post("/orders/:id/realize", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  const user = (req as any).currentUser;
  const { itemIds, warehouseId, comment } = req.body; // itemIds: number[] (partial) or empty for all

  try {
    const order = await db.query.customerOrdersTable.findFirst({ where: eq(customerOrdersTable.id, orderId) });
    if (!order) return res.status(404).json({ error: "Order not found" });

    const allItems = await db.select().from(customerOrderItemsTable)
      .where(and(eq(customerOrderItemsTable.orderId, orderId), eq(customerOrderItemsTable.status, "pending")));

    const toRealize = itemIds?.length ? allItems.filter(i => itemIds.includes(i.id)) : allItems;
    if (toRealize.length === 0) return res.status(400).json({ error: "No items to realize" });

    // Check stock availability before proceeding
    if (warehouseId) {
      const stockIssues: string[] = [];
      for (const item of toRealize) {
        if (item.productId) {
          const [level] = await db.select().from(stockLevelsTable)
            .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, warehouseId)));
          const available = Number(level?.quantity ?? 0);
          const needed = Number(item.quantity);
          if (available < needed) {
            stockIssues.push(`«${item.nameSnapshot}»: нужно ${needed}, на складе ${available}`);
          }
        }
      }
      if (stockIssues.length > 0) {
        return res.status(400).json({ error: `Недостаточно товаров на складе:\n${stockIssues.join("\n")}` });
      }
    }

    const number = getNextNumber("РЕ");
    const totalRevenue = toRealize.reduce((s, i) => s + Number(i.retailPrice) * Number(i.quantity), 0);
    const totalCost = toRealize.reduce((s, i) => s + Number(i.costPrice || 0) * Number(i.quantity), 0);

    const [real] = await db.insert(realizationsTable).values({
      number, orderId, organizationId: order.organizationId,
      warehouseId: warehouseId || null,
      status: "posted", date: new Date(), comment,
      totalRevenue: String(totalRevenue), totalCost: String(totalCost),
      createdBy: user.id,
    }).returning();

    for (const item of toRealize) {
      await db.insert(realizationItemsTable).values({
        realizationId: real.id, orderItemId: item.id,
        productId: item.productId,
        nameSnapshot: item.nameSnapshot, articleSnapshot: item.articleSnapshot,
        quantity: item.quantity,
        retailPrice: item.retailPrice,
        costPrice: item.costPrice || "0",
        total: String(Number(item.retailPrice) * Number(item.quantity)),
      });

      await db.update(customerOrderItemsTable)
        .set({ status: "realized", updatedAt: new Date() })
        .where(eq(customerOrderItemsTable.id, item.id));

      // Write off from stock
      if (item.productId && warehouseId) {
        const [level] = await db.select().from(stockLevelsTable)
          .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, warehouseId)));
        const before = Number(level?.quantity || 0);
        const after = Math.max(0, before - Number(item.quantity));
        if (level) {
          await db.update(stockLevelsTable)
            .set({ quantity: String(after) })
            .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, warehouseId)));
        }
        await db.insert(stockMovementsTable).values({
          productId: item.productId, warehouseId,
          type: "realization",
          quantity: item.quantity,
          quantityBefore: String(before), quantityAfter: String(after),
          documentType: "realization", documentId: real.id,
          notes: `Реализация ${real.number} по заказу ${order.number}`,
          createdBy: user.id,
        });
      }
    }

    await db.update(customerOrdersTable)
      .set({ status: "issued", updatedAt: new Date() })
      .where(eq(customerOrdersTable.id, orderId));

    await recalcOrderTotals(orderId);
    res.json({ realization: real });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Return items ──────────────────────────────────────────────
router.post("/orders/:id/return", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  const user = (req as any).currentUser;
  const { itemIds, returnToStock, warehouseId, reason } = req.body;

  try {
    const order = await db.query.customerOrdersTable.findFirst({ where: eq(customerOrdersTable.id, orderId) });
    if (!order) return res.status(404).json({ error: "Order not found" });

    const realizedItems = await db.select().from(customerOrderItemsTable)
      .where(and(eq(customerOrderItemsTable.orderId, orderId), eq(customerOrderItemsTable.status, "realized")));

    const toReturn = itemIds?.length ? realizedItems.filter(i => itemIds.includes(i.id)) : realizedItems;
    if (toReturn.length === 0) return res.status(400).json({ error: "No realized items to return" });

    const totalRefund = toReturn.reduce((s, i) => s + Number(i.retailPrice) * Number(i.quantity), 0);
    const number = getNextNumber("ВО");

    const [ret] = await db.insert(returnsTable).values({
      number, orderId, warehouseId: warehouseId || null,
      status: "posted", returnToStock: !!returnToStock,
      reason, date: new Date(),
      totalRefund: String(totalRefund),
      createdBy: user.id,
    }).returning();

    for (const item of toReturn) {
      await db.insert(returnItemsTable).values({
        returnId: ret.id, orderItemId: item.id,
        productId: item.productId,
        nameSnapshot: item.nameSnapshot,
        quantity: item.quantity,
        refundAmount: String(Number(item.retailPrice) * Number(item.quantity)),
      });

      await db.update(customerOrderItemsTable)
        .set({ status: "returned", updatedAt: new Date() })
        .where(eq(customerOrderItemsTable.id, item.id));

      // Return to stock if needed
      if (returnToStock && item.productId && warehouseId) {
        const [level] = await db.select().from(stockLevelsTable)
          .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, warehouseId)));
        const before = Number(level?.quantity || 0);
        const after = before + Number(item.quantity);
        if (level) {
          await db.update(stockLevelsTable)
            .set({ quantity: String(after) })
            .where(and(eq(stockLevelsTable.productId, item.productId), eq(stockLevelsTable.warehouseId, warehouseId)));
        } else {
          await db.insert(stockLevelsTable).values({
            productId: item.productId, warehouseId,
            quantity: item.quantity, reserved: "0",
          });
        }
        await db.insert(stockMovementsTable).values({
          productId: item.productId, warehouseId, type: "return",
          quantity: item.quantity, quantityBefore: String(before), quantityAfter: String(after),
          documentType: "return", documentId: ret.id,
          notes: `Возврат ${ret.number} по заказу ${order.number}`,
          createdBy: user.id,
        });
      }
    }

    await db.update(customerOrdersTable)
      .set({ status: "return", updatedAt: new Date() })
      .where(eq(customerOrdersTable.id, orderId));

    await recalcOrderTotals(orderId);
    res.json({ return: ret });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Add payment ──────────────────────────────────────────────
router.post("/orders/:id/payments", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  const user = (req as any).currentUser;
  const { type = "income", totalAmount, comment, items = [] } = req.body;
  try {
    const [payment] = await db.insert(paymentsTable).values({
      orderId, type, totalAmount: String(totalAmount), comment, createdBy: user.id,
    }).returning();

    if (items.length > 0) {
      await db.insert(paymentItemsTable).values(
        items.map((it: any) => ({ paymentId: payment.id, accountId: it.accountId, amount: String(it.amount) }))
      );
      // Update account balances
      for (const it of items) {
        const delta = type === "income" ? Number(it.amount) : -Number(it.amount);
        await db.execute(sql`
          UPDATE finance_accounts SET balance = balance + ${delta} WHERE id = ${it.accountId}
        `);
      }
    }

    // Update order paid
    await db.execute(sql`
      UPDATE customer_orders SET total_paid = (
        SELECT COALESCE(SUM(total_amount), 0) FROM payments WHERE order_id = ${orderId} AND type = 'income' AND deleted_at IS NULL
      ) WHERE id = ${orderId}
    `);

    res.status(201).json(payment);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Add extra income/expense ──────────────────────────────────────────────
router.post("/orders/:id/extras", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  const user = (req as any).currentUser;
  const { type, amount, description } = req.body;
  try {
    const [extra] = await db.insert(orderExtrasTable).values({
      orderId, type, amount: String(amount), description, createdBy: user.id,
    }).returning();
    res.status(201).json(extra);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Delete payment ──────────────────────────────────────────────
router.delete("/orders/:orderId/payments/:paymentId", requireAuth, requireRole("admin"), async (req, res) => {
  const orderId = parseInt(req.params.orderId);
  const paymentId = parseInt(req.params.paymentId);
  try {
    const [payment] = await db.select().from(paymentsTable)
      .where(and(eq(paymentsTable.id, paymentId), eq(paymentsTable.orderId, orderId), isNull(paymentsTable.deletedAt)));
    if (!payment) return res.status(404).json({ error: "Payment not found" });

    // Reverse account balances
    const payItems = await db.select().from(paymentItemsTable).where(eq(paymentItemsTable.paymentId, paymentId));
    for (const pi of payItems) {
      const delta = payment.type === "income" ? -Number(pi.amount) : Number(pi.amount);
      await db.execute(sql`UPDATE finance_accounts SET balance = balance + ${delta} WHERE id = ${pi.accountId}`);
    }

    // Soft-delete payment
    await db.update(paymentsTable).set({ deletedAt: new Date() }).where(eq(paymentsTable.id, paymentId));

    // Recalc total_paid on order
    await db.execute(sql`
      UPDATE customer_orders SET total_paid = (
        SELECT COALESCE(SUM(total_amount), 0) FROM payments WHERE order_id = ${orderId} AND type = 'income' AND deleted_at IS NULL
      ) WHERE id = ${orderId}
    `);

    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Delete realization ──────────────────────────────────────────────
router.delete("/orders/:orderId/realizations/:realizationId", requireAuth, requireRole("admin"), async (req, res) => {
  const orderId = parseInt(req.params.orderId);
  const realizationId = parseInt(req.params.realizationId);
  try {
    const [real] = await db.select().from(realizationsTable)
      .where(and(eq(realizationsTable.id, realizationId), eq(realizationsTable.orderId, orderId), isNull(realizationsTable.deletedAt)));
    if (!real) return res.status(404).json({ error: "Realization not found" });

    const realItems = await db.select().from(realizationItemsTable)
      .where(eq(realizationItemsTable.realizationId, realizationId));

    for (const item of realItems) {
      // Restore stock
      if (item.productId && real.warehouseId) {
        await db.execute(sql`
          UPDATE stock_levels SET quantity = quantity + ${Number(item.quantity)}
          WHERE product_id = ${item.productId} AND warehouse_id = ${real.warehouseId}
        `);
      }
      // Revert item status back to pending
      if (item.orderItemId) {
        await db.update(customerOrderItemsTable)
          .set({ status: "pending", updatedAt: new Date() })
          .where(eq(customerOrderItemsTable.id, item.orderItemId));
      }
    }

    // Remove stock movements for this realization
    await db.delete(stockMovementsTable).where(
      and(eq(stockMovementsTable.documentType, "realization"), eq(stockMovementsTable.documentId, realizationId))
    );

    // Soft-delete realization
    await db.update(realizationsTable).set({ deletedAt: new Date() }).where(eq(realizationsTable.id, realizationId));

    // Revert order status if no more realizations
    const remaining = await db.select().from(realizationsTable)
      .where(and(eq(realizationsTable.orderId, orderId), isNull(realizationsTable.deletedAt)));
    if (remaining.length === 0) {
      await db.update(customerOrdersTable)
        .set({ status: "in_work", updatedAt: new Date() })
        .where(and(eq(customerOrdersTable.id, orderId), eq(customerOrdersTable.status, "issued")));
    }

    await recalcOrderTotals(orderId);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Delete return ──────────────────────────────────────────────
router.delete("/orders/:orderId/returns/:returnId", requireAuth, requireRole("admin"), async (req, res) => {
  const orderId = parseInt(req.params.orderId);
  const returnId = parseInt(req.params.returnId);
  try {
    const [ret] = await db.select().from(returnsTable)
      .where(and(eq(returnsTable.id, returnId), eq(returnsTable.orderId, orderId), isNull(returnsTable.deletedAt)));
    if (!ret) return res.status(404).json({ error: "Return not found" });

    const retItems = await db.select().from(returnItemsTable).where(eq(returnItemsTable.returnId, returnId));

    for (const item of retItems) {
      // If was returned to stock, deduct it back
      if (ret.returnToStock && item.productId && ret.warehouseId) {
        await db.execute(sql`
          UPDATE stock_levels SET quantity = GREATEST(0, quantity - ${Number(item.quantity)})
          WHERE product_id = ${item.productId} AND warehouse_id = ${ret.warehouseId}
        `);
      }
      // Revert item status back to realized
      if (item.orderItemId) {
        await db.update(customerOrderItemsTable)
          .set({ status: "realized", updatedAt: new Date() })
          .where(eq(customerOrderItemsTable.id, item.orderItemId));
      }
    }

    // Remove stock movements for this return
    await db.delete(stockMovementsTable).where(
      and(eq(stockMovementsTable.documentType, "return"), eq(stockMovementsTable.documentId, returnId))
    );

    // Soft-delete return
    await db.update(returnsTable).set({ deletedAt: new Date() }).where(eq(returnsTable.id, returnId));

    await recalcOrderTotals(orderId);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Delete order extra ──────────────────────────────────────────────
router.delete("/orders/:orderId/extras/:extraId", requireAuth, requireRole("admin"), async (req, res) => {
  const orderId = parseInt(req.params.orderId);
  const extraId = parseInt(req.params.extraId);
  try {
    const [extra] = await db.select().from(orderExtrasTable)
      .where(and(eq(orderExtrasTable.id, extraId), eq(orderExtrasTable.orderId, orderId)));
    if (!extra) return res.status(404).json({ error: "Extra not found" });
    await db.delete(orderExtrasTable).where(eq(orderExtrasTable.id, extraId));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Get linked documents (for deletion preview) ──────────────────────────────────────────────
router.get("/orders/:id/linked-documents", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const payments = await db.select().from(paymentsTable).where(and(eq(paymentsTable.orderId, id), isNull(paymentsTable.deletedAt)));
    const extras = await db.select().from(orderExtrasTable).where(eq(orderExtrasTable.orderId, id));
    const realizations = await db.select().from(realizationsTable).where(and(eq(realizationsTable.orderId, id), isNull(realizationsTable.deletedAt)));
    const returns = await db.select().from(returnsTable).where(and(eq(returnsTable.orderId, id), isNull(returnsTable.deletedAt)));
    const supplierOrders = await db.select().from(supplierOrdersTable).where(and(eq(supplierOrdersTable.customerOrderId, id), isNull(supplierOrdersTable.deletedAt)));
    res.json({ payments, extras, realizations, returns, supplierOrders });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Delete order ──────────────────────────────────────────────
router.delete("/orders/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseInt(req.params.id);
  const user = (req as any).currentUser;
  // Support both legacy ?cascade=true and new selective body
  const legacyCascade = req.query.cascade === "true";
  const {
    selectedGroups,
  }: {
    selectedGroups?: {
      realizations?: boolean;
      returns?: boolean;
      payments?: boolean;
      supplierOrders?: boolean;
      extras?: boolean;
    };
  } = req.body || {};

  // Resolve which groups to delete
  const delRealizations = legacyCascade || !!(selectedGroups?.realizations);
  const delReturns      = legacyCascade || !!(selectedGroups?.returns);
  const delPayments     = legacyCascade || !!(selectedGroups?.payments);
  const delSuppliers    = legacyCascade || !!(selectedGroups?.supplierOrders);
  const delExtras       = legacyCascade || !!(selectedGroups?.extras);

  try {
    // ── Save snapshot to trash ──
    const [orderSnap] = await db.select().from(customerOrdersTable).where(eq(customerOrdersTable.id, id));
    const orderItems = await db.select().from(customerOrderItemsTable).where(eq(customerOrderItemsTable.orderId, id));
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    if (orderSnap) {
      await db.insert(trashItemsTable).values({
        entityType: "order",
        entityId: id,
        entityNumber: orderSnap.number,
        entityName: `Заказ #${orderSnap.number}`,
        entityData: { ...orderSnap, items: orderItems },
        deletedBy: user?.id,
        expiresAt,
      });
    }

    // ── 1. Realizations: restore stock → delete items → delete movements → delete realizations
    if (delRealizations) {
      const realizations = await db.select().from(realizationsTable).where(eq(realizationsTable.orderId, id));
      for (const real of realizations) {
        const realItems = await db.select().from(realizationItemsTable)
          .where(eq(realizationItemsTable.realizationId, real.id));
        for (const item of realItems) {
          if (item.productId && real.warehouseId) {
            await db.execute(sql`
              UPDATE stock_levels
              SET quantity = quantity + ${Number(item.quantity)}
              WHERE product_id = ${item.productId} AND warehouse_id = ${real.warehouseId}
            `);
          }
        }
        await db.delete(realizationItemsTable).where(eq(realizationItemsTable.realizationId, real.id));
        await db.delete(stockMovementsTable).where(
          and(eq(stockMovementsTable.documentType, "realization"), eq(stockMovementsTable.documentId, real.id))
        );
      }
      await db.delete(realizationsTable).where(eq(realizationsTable.orderId, id));
    }

    // ── 2. Returns: remove stock that was returned → delete items → delete movements → delete returns
    if (delReturns) {
      const returns = await db.select().from(returnsTable).where(eq(returnsTable.orderId, id));
      for (const ret of returns) {
        if (ret.returnToStock && ret.warehouseId) {
          const retItems = await db.select().from(returnItemsTable).where(eq(returnItemsTable.returnId, ret.id));
          for (const item of retItems) {
            if (item.productId) {
              await db.execute(sql`
                UPDATE stock_levels
                SET quantity = GREATEST(0, quantity - ${Number(item.quantity)})
                WHERE product_id = ${item.productId} AND warehouse_id = ${ret.warehouseId}
              `);
            }
          }
        }
        await db.delete(returnItemsTable).where(eq(returnItemsTable.returnId, ret.id));
        await db.delete(stockMovementsTable).where(
          and(eq(stockMovementsTable.documentType, "return"), eq(stockMovementsTable.documentId, ret.id))
        );
      }
      await db.delete(returnsTable).where(eq(returnsTable.orderId, id));
    }

    // ── 3. Payments: reverse account balances → delete items → delete payments
    if (delPayments) {
      const payments = await db.select().from(paymentsTable).where(eq(paymentsTable.orderId, id));
      for (const payment of payments) {
        const payItems = await db.select().from(paymentItemsTable)
          .where(eq(paymentItemsTable.paymentId, payment.id));
        for (const pi of payItems) {
          const delta = payment.type === "income" ? -Number(pi.amount) : Number(pi.amount);
          await db.execute(sql`UPDATE finance_accounts SET balance = balance + ${delta} WHERE id = ${pi.accountId}`);
        }
        await db.delete(paymentItemsTable).where(eq(paymentItemsTable.paymentId, payment.id));
      }
      await db.delete(paymentsTable).where(eq(paymentsTable.orderId, id));
    }

    // ── 4. Supplier orders + items
    if (delSuppliers) {
      const suppOrders = await db.select().from(supplierOrdersTable)
        .where(eq(supplierOrdersTable.customerOrderId, id));
      for (const so of suppOrders) {
        await db.delete(supplierOrderItemsTable).where(eq(supplierOrderItemsTable.supplierOrderId, so.id));
      }
      await db.delete(supplierOrdersTable).where(eq(supplierOrdersTable.customerOrderId, id));
    }

    // ── 5. Extras
    if (delExtras) {
      await db.delete(orderExtrasTable).where(eq(orderExtrasTable.orderId, id));
    }

    // ── Soft-delete the order (hides it from lists, preserved in trash)
    await db.update(customerOrdersTable)
      .set({ deletedAt: new Date() })
      .where(eq(customerOrdersTable.id, id));

    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Get order payments ──────────────────────────────────────────────
router.get("/orders/:id/payments", requireAuth, async (req, res) => {
  const orderId = parseInt(req.params.id);
  try {
    const payments = await db.select().from(paymentsTable)
      .where(and(eq(paymentsTable.orderId, orderId), isNull(paymentsTable.deletedAt)))
      .orderBy(desc(paymentsTable.createdAt));
    res.json(payments);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Helper: get full order data ──────────────────────────────────────────────
async function getOrderFull(id: number) {
  const [order] = await db
    .select({
      order: customerOrdersTable,
      clientName: clientsTable.name,
      clientType: clientsTable.type,
      clientNoOrder: clientsTable.noOrder,
      clientPrepaymentOnly: clientsTable.prepaymentOnly,
      managerName: usersTable.name,
      orgName: organizationsTable.name,
    })
    .from(customerOrdersTable)
    .leftJoin(clientsTable, eq(customerOrdersTable.clientId, clientsTable.id))
    .leftJoin(usersTable, eq(customerOrdersTable.managerId, usersTable.id))
    .leftJoin(organizationsTable, eq(customerOrdersTable.organizationId, organizationsTable.id))
    .where(eq(customerOrdersTable.id, id));

  if (!order) return null;

  const items = await db.select({
    item: customerOrderItemsTable,
    productArticle: productsTable.article,
    productBrand: productsTable.brand,
  })
    .from(customerOrderItemsTable)
    .leftJoin(productsTable, eq(customerOrderItemsTable.productId, productsTable.id))
    .where(eq(customerOrderItemsTable.orderId, id));

  const payments = await db.select().from(paymentsTable).where(and(eq(paymentsTable.orderId, id), isNull(paymentsTable.deletedAt)));
  const extras = await db.select().from(orderExtrasTable).where(eq(orderExtrasTable.orderId, id));
  const realizations = await db.select().from(realizationsTable).where(and(eq(realizationsTable.orderId, id), isNull(realizationsTable.deletedAt)));
  const rets = await db.select().from(returnsTable).where(and(eq(returnsTable.orderId, id), isNull(returnsTable.deletedAt)));
  const supplierOrders = await db.select().from(supplierOrdersTable).where(and(eq(supplierOrdersTable.customerOrderId, id), isNull(supplierOrdersTable.deletedAt)));

  // Calculate profit
  const revenue = items.reduce((s, r) => r.item.status === "realized" ? s + Number(r.item.retailPrice) * Number(r.item.quantity) : s, 0);
  const cost = items.reduce((s, r) => r.item.status === "realized" ? s + Number(r.item.costPrice || 0) * Number(r.item.quantity) : s, 0);
  const extraIncome = extras.filter(e => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
  const extraExpense = extras.filter(e => e.type === "expense").reduce((s, e) => s + Number(e.amount), 0);
  const grossMargin = revenue - cost;
  const netProfit = grossMargin + extraIncome - extraExpense;

  return {
    ...order.order,
    clientName: order.clientName,
    clientType: order.clientType,
    clientNoOrder: order.clientNoOrder,
    clientPrepaymentOnly: order.clientPrepaymentOnly,
    managerName: order.managerName,
    orgName: order.orgName,
    items: items.map(r => ({ ...r.item, productArticle: r.productArticle, productBrand: r.productBrand })),
    payments,
    extras,
    realizations,
    returns: rets,
    supplierOrders,
    profit: { revenue, cost, grossMargin, extraIncome, extraExpense, netProfit },
  };
}

async function recalcOrderTotals(orderId: number) {
  const items = await db.select().from(customerOrderItemsTable).where(eq(customerOrderItemsTable.orderId, orderId));
  const totalRevenue = items.reduce((s, i) => s + Number(i.retailPrice) * Number(i.quantity), 0);
  const totalCost = items.reduce((s, i) => s + Number(i.costPrice || 0) * Number(i.quantity), 0);
  await db.update(customerOrdersTable)
    .set({ totalRevenue: String(totalRevenue), totalCost: String(totalCost), updatedAt: new Date() })
    .where(eq(customerOrdersTable.id, orderId));
}

export default router;
