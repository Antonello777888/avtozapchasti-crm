import { pgTable, serial, text, numeric, integer, timestamp, boolean, pgEnum } from "drizzle-orm/pg-core";
import { productsTable } from "./products";
import { usersTable } from "./users";
import { customerOrdersTable, customerOrderItemsTable } from "./orders";
import { warehousesTable } from "./core";

export const returnStatusEnum = pgEnum("return_status", ["draft", "posted", "cancelled"]);

export const returnsTable = pgTable("returns", {
  id: serial("id").primaryKey(),
  number: text("number").notNull().unique(),
  orderId: integer("order_id").references(() => customerOrdersTable.id, { onDelete: "set null" }),
  warehouseId: integer("warehouse_id").references(() => warehousesTable.id, { onDelete: "set null" }),
  status: returnStatusEnum("status").notNull().default("draft"),
  returnToStock: boolean("return_to_stock").notNull().default(true),
  reason: text("reason"),
  date: timestamp("date").notNull().defaultNow(),
  totalRefund: numeric("total_refund", { precision: 12, scale: 2 }).notNull().default("0"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const returnItemsTable = pgTable("return_items", {
  id: serial("id").primaryKey(),
  returnId: integer("return_id").notNull().references(() => returnsTable.id, { onDelete: "cascade" }),
  orderItemId: integer("order_item_id").references(() => customerOrderItemsTable.id, { onDelete: "set null" }),
  productId: integer("product_id").references(() => productsTable.id, { onDelete: "set null" }),
  nameSnapshot: text("name_snapshot").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  refundAmount: numeric("refund_amount", { precision: 12, scale: 2 }).notNull(),
});

export type Return = typeof returnsTable.$inferSelect;
export type ReturnItem = typeof returnItemsTable.$inferSelect;
