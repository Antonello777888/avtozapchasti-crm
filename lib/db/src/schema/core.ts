import { pgTable, serial, text, boolean, timestamp, integer } from "drizzle-orm/pg-core";

export const organizationsTable = pgTable("organizations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  inn: text("inn"),
  kpp: text("kpp"),
  ogrn: text("ogrn"),
  address: text("address"),
  phone: text("phone"),
  email: text("email"),
  director: text("director"),
  bankName: text("bank_name"),
  bik: text("bik"),
  checkingAccount: text("checking_account"),
  corrAccount: text("corr_account"),
  logoUrl: text("logo_url"),
  contractTemplate: text("contract_template"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const warehousesTable = pgTable("warehouses", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").references(() => organizationsTable.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  address: text("address"),
  isActive: boolean("is_active").notNull().default(true),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const unitsTable = pgTable("units", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Organization = typeof organizationsTable.$inferSelect;
export type Warehouse = typeof warehousesTable.$inferSelect;
export type Unit = typeof unitsTable.$inferSelect;
