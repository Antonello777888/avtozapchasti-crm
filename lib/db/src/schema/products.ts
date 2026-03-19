import { pgTable, serial, text, numeric, integer, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { suppliersTable } from "./suppliers";
import { warehousesTable, unitsTable } from "./core";
import { usersTable } from "./users";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  article: text("article"),
  brand: text("brand"),
  name: text("name").notNull(),
  unitId: integer("unit_id").references(() => unitsTable.id, { onDelete: "set null" }),
  barcode: text("barcode"),
  description: text("description"),
  comment: text("comment"),
  retailPrice: numeric("retail_price", { precision: 12, scale: 2 }),
  costPrice: numeric("cost_price", { precision: 12, scale: 2 }),
  minStock: numeric("min_stock", { precision: 12, scale: 3 }).default("0"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  importedAt: timestamp("imported_at"),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  articleUniqueIdx: uniqueIndex("products_article_unique_idx")
    .on(table.article)
    .where(sql`${table.article} IS NOT NULL AND ${table.deletedAt} IS NULL`),
}));

export const stockLevelsTable = pgTable("stock_levels", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => productsTable.id, { onDelete: "cascade" }),
  warehouseId: integer("warehouse_id").notNull().references(() => warehousesTable.id, { onDelete: "cascade" }),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull().default("0"),
  reserved: numeric("reserved", { precision: 12, scale: 3 }).notNull().default("0"),
});

export const productPricesTable = pgTable("product_prices", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => productsTable.id, { onDelete: "cascade" }),
  supplierId: integer("supplier_id").references(() => suppliersTable.id, { onDelete: "set null" }),
  costPrice: numeric("cost_price", { precision: 12, scale: 2 }).notNull(),
  retailPrice: numeric("retail_price", { precision: 12, scale: 2 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Product = typeof productsTable.$inferSelect;
export type StockLevel = typeof stockLevelsTable.$inferSelect;
export type ProductPrice = typeof productPricesTable.$inferSelect;
