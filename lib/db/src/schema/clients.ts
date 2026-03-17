import { pgTable, serial, text, boolean, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const clientTypeEnum = pgEnum("client_type", ["retail", "wholesale", "online"]);

export const clientsTable = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: clientTypeEnum("type").notNull().default("retail"),
  comment: text("comment"),
  noOrder: boolean("no_order").notNull().default(false),
  prepaymentOnly: boolean("prepayment_only").notNull().default(false),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  importedAt: timestamp("imported_at"),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const clientPhonesTable = pgTable("client_phones", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  phone: text("phone").notNull(),
  label: text("label"),
});

export const clientEmailsTable = pgTable("client_emails", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  label: text("label"),
});

export const clientVehiclesTable = pgTable("client_vehicles", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  make: text("make").notNull(),
  model: text("model"),
  year: integer("year"),
  vin: text("vin"),
  bodyNumber: text("body_number"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Client = typeof clientsTable.$inferSelect;
export type ClientPhone = typeof clientPhonesTable.$inferSelect;
export type ClientEmail = typeof clientEmailsTable.$inferSelect;
export type ClientVehicle = typeof clientVehiclesTable.$inferSelect;
