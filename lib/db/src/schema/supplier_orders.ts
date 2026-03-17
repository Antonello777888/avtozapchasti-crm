import { pgTable, serial, text, numeric, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { suppliersTable } from "./suppliers";
import { organizationsTable } from "./core";
import { usersTable } from "./users";
import { customerOrdersTable, customerOrderItemsTable } from "./orders";
import { productsTable } from "./products";

export const supplierOrderStatusEnum = pgEnum("supplier_order_status", [
  "draft",
  "sent",
  "partially_received",
  "received",
  "cancelled",
]);

export const supplierOrdersTable = pgTable("supplier_orders", {
  id: serial("id").primaryKey(),
  number: text("number").notNull().unique(),
  supplierId: integer("supplier_id").references(() => suppliersTable.id, { onDelete: "set null" }),
  organizationId: integer("organization_id").references(() => organizationsTable.id, { onDelete: "set null" }),
  customerOrderId: integer("customer_order_id").references(() => customerOrdersTable.id, { onDelete: "set null" }),
  status: supplierOrderStatusEnum("status").notNull().default("draft"),
  expectedDate: timestamp("expected_date"),
  comment: text("comment"),
  totalCost: numeric("total_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const supplierOrderItemsTable = pgTable("supplier_order_items", {
  id: serial("id").primaryKey(),
  supplierOrderId: integer("supplier_order_id").notNull().references(() => supplierOrdersTable.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => productsTable.id, { onDelete: "set null" }),
  orderItemId: integer("order_item_id").references(() => customerOrderItemsTable.id, { onDelete: "set null" }),
  nameSnapshot: text("name_snapshot").notNull(),
  articleSnapshot: text("article_snapshot"),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  costPrice: numeric("cost_price", { precision: 12, scale: 2 }),
  total: numeric("total", { precision: 12, scale: 2 }).notNull().default("0"),
});

export type SupplierOrder = typeof supplierOrdersTable.$inferSelect;
export type SupplierOrderItem = typeof supplierOrderItemsTable.$inferSelect;
