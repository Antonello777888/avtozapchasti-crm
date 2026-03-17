import { pgTable, serial, text, numeric, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { warehousesTable, organizationsTable } from "./core";
import { productsTable } from "./products";
import { usersTable } from "./users";
import { customerOrdersTable, customerOrderItemsTable } from "./orders";

export const realizationStatusEnum = pgEnum("realization_status", ["draft", "posted", "cancelled"]);

export const realizationsTable = pgTable("realizations", {
  id: serial("id").primaryKey(),
  number: text("number").notNull().unique(),
  orderId: integer("order_id").references(() => customerOrdersTable.id, { onDelete: "set null" }),
  organizationId: integer("organization_id").references(() => organizationsTable.id, { onDelete: "set null" }),
  warehouseId: integer("warehouse_id").references(() => warehousesTable.id, { onDelete: "set null" }),
  status: realizationStatusEnum("status").notNull().default("draft"),
  date: timestamp("date").notNull().defaultNow(),
  comment: text("comment"),
  totalRevenue: numeric("total_revenue", { precision: 12, scale: 2 }).notNull().default("0"),
  totalCost: numeric("total_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const realizationItemsTable = pgTable("realization_items", {
  id: serial("id").primaryKey(),
  realizationId: integer("realization_id").notNull().references(() => realizationsTable.id, { onDelete: "cascade" }),
  orderItemId: integer("order_item_id").references(() => customerOrderItemsTable.id, { onDelete: "set null" }),
  productId: integer("product_id").references(() => productsTable.id, { onDelete: "set null" }),
  nameSnapshot: text("name_snapshot").notNull(),
  articleSnapshot: text("article_snapshot"),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  retailPrice: numeric("retail_price", { precision: 12, scale: 2 }).notNull(),
  costPrice: numeric("cost_price", { precision: 12, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
});

export type Realization = typeof realizationsTable.$inferSelect;
export type RealizationItem = typeof realizationItemsTable.$inferSelect;
