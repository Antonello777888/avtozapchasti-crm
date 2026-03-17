import { pgTable, serial, text, numeric, integer, timestamp, boolean, pgEnum } from "drizzle-orm/pg-core";
import { clientsTable } from "./clients";
import { usersTable } from "./users";
import { organizationsTable, warehousesTable } from "./core";
import { productsTable } from "./products";

export const orderStatusEnum = pgEnum("order_status", [
  "new",
  "in_work",
  "issued",
  "cancelled",
  "return",
  "issued_to_realize",
  "invoiced",
  "debt",
  "realized_not_issued",
]);

export const supplyStatusEnum = pgEnum("supply_status", ["pending", "partial", "supplied"]);

export const customerOrdersTable = pgTable("customer_orders", {
  id: serial("id").primaryKey(),
  number: text("number").notNull().unique(),
  organizationId: integer("organization_id").references(() => organizationsTable.id, { onDelete: "set null" }),
  clientId: integer("client_id").references(() => clientsTable.id, { onDelete: "set null" }),
  managerId: integer("manager_id").references(() => usersTable.id, { onDelete: "set null" }),
  status: orderStatusEnum("status").notNull().default("new"),
  comment: text("comment"),
  internalNote: text("internal_note"),
  totalRevenue: numeric("total_revenue", { precision: 12, scale: 2 }).notNull().default("0"),
  totalCost: numeric("total_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  totalPaid: numeric("total_paid", { precision: 12, scale: 2 }).notNull().default("0"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  deleteRequestedAt: timestamp("delete_requested_at"),
  deleteRequestedBy: integer("delete_requested_by").references(() => usersTable.id, { onDelete: "set null" }),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const orderItemStatusEnum = pgEnum("order_item_status", ["pending", "realized", "returned", "cancelled"]);

export const customerOrderItemsTable = pgTable("customer_order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => customerOrdersTable.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => productsTable.id, { onDelete: "set null" }),
  articleSnapshot: text("article_snapshot"),
  brandSnapshot: text("brand_snapshot"),
  nameSnapshot: text("name_snapshot").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  retailPrice: numeric("retail_price", { precision: 12, scale: 2 }).notNull(),
  costPrice: numeric("cost_price", { precision: 12, scale: 2 }),
  warehouseId: integer("warehouse_id").references(() => warehousesTable.id, { onDelete: "set null" }),
  supplyStatus: supplyStatusEnum("supply_status").notNull().default("pending"),
  status: orderItemStatusEnum("status").notNull().default("pending"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type CustomerOrder = typeof customerOrdersTable.$inferSelect;
export type CustomerOrderItem = typeof customerOrderItemsTable.$inferSelect;
