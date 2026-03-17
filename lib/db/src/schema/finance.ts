import { pgTable, serial, text, numeric, integer, timestamp, boolean, pgEnum } from "drizzle-orm/pg-core";
import { organizationsTable } from "./core";
import { usersTable } from "./users";
import { customerOrdersTable } from "./orders";

export const accountTypeEnum = pgEnum("account_type", ["cash", "terminal", "bank"]);
export const paymentTypeEnum = pgEnum("payment_type", ["income", "expense"]);

export const financeAccountsTable = pgTable("finance_accounts", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").references(() => organizationsTable.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  type: accountTypeEnum("type").notNull(),
  balance: numeric("balance", { precision: 12, scale: 2 }).notNull().default("0"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const paymentsTable = pgTable("payments", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => customerOrdersTable.id, { onDelete: "set null" }),
  type: paymentTypeEnum("type").notNull().default("income"),
  totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
  date: timestamp("date").notNull().defaultNow(),
  comment: text("comment"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const paymentItemsTable = pgTable("payment_items", {
  id: serial("id").primaryKey(),
  paymentId: integer("payment_id").notNull().references(() => paymentsTable.id, { onDelete: "cascade" }),
  accountId: integer("account_id").notNull().references(() => financeAccountsTable.id, { onDelete: "restrict" }),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
});

export const orderExtrasTable = pgTable("order_extras", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => customerOrdersTable.id, { onDelete: "cascade" }),
  type: paymentTypeEnum("type").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  description: text("description").notNull(),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FinanceAccount = typeof financeAccountsTable.$inferSelect;
export type Payment = typeof paymentsTable.$inferSelect;
export type PaymentItem = typeof paymentItemsTable.$inferSelect;
export type OrderExtra = typeof orderExtrasTable.$inferSelect;
