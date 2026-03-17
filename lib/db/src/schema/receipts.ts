import { pgTable, serial, text, numeric, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { suppliersTable } from "./suppliers";
import { warehousesTable, organizationsTable } from "./core";
import { productsTable } from "./products";
import { usersTable } from "./users";
import { customerOrdersTable, customerOrderItemsTable } from "./orders";

export const receiptStatusEnum = pgEnum("receipt_status", ["draft", "posted", "cancelled"]);

export const receiptsTable = pgTable("receipts", {
  id: serial("id").primaryKey(),
  number: text("number").notNull().unique(),
  organizationId: integer("organization_id").references(() => organizationsTable.id, { onDelete: "set null" }),
  warehouseId: integer("warehouse_id").references(() => warehousesTable.id, { onDelete: "set null" }),
  supplierId: integer("supplier_id").references(() => suppliersTable.id, { onDelete: "set null" }),
  orderId: integer("order_id").references(() => customerOrdersTable.id, { onDelete: "set null" }),
  status: receiptStatusEnum("status").notNull().default("draft"),
  date: timestamp("date").notNull().defaultNow(),
  comment: text("comment"),
  totalCost: numeric("total_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const receiptItemsTable = pgTable("receipt_items", {
  id: serial("id").primaryKey(),
  receiptId: integer("receipt_id").notNull().references(() => receiptsTable.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => productsTable.id, { onDelete: "set null" }),
  orderItemId: integer("order_item_id").references(() => customerOrderItemsTable.id, { onDelete: "set null" }),
  nameSnapshot: text("name_snapshot").notNull(),
  articleSnapshot: text("article_snapshot"),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  costPrice: numeric("cost_price", { precision: 12, scale: 2 }).notNull(),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
});

export type Receipt = typeof receiptsTable.$inferSelect;
export type ReceiptItem = typeof receiptItemsTable.$inferSelect;
