import { pgTable, serial, integer, numeric, text, timestamp, pgEnum, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";
import { usersTable } from "./users";

export const paymentMethodEnum = pgEnum("payment_method", ["cash", "card", "qr"]);
export const saleStatusEnum = pgEnum("sale_status", ["completed", "refunded"]);

export const salesTable = pgTable("sales", {
  id: serial("id").primaryKey(),
  receiptNumber: text("receipt_number").notNull().unique(),
  clientId: integer("client_id").references(() => clientsTable.id, { onDelete: "set null" }),
  items: json("items").notNull().$type<Array<{
    productId: number;
    productName: string;
    quantity: number;
    price: number;
    discount: number;
    total: number;
  }>>(),
  subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
  discount: numeric("discount", { precision: 12, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  status: saleStatusEnum("status").notNull().default("completed"),
  notes: text("notes"),
  cashierId: integer("cashier_id").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSaleSchema = createInsertSchema(salesTable).omit({ id: true, createdAt: true });
export type InsertSale = z.infer<typeof insertSaleSchema>;
export type Sale = typeof salesTable.$inferSelect;
