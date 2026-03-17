import { pgTable, serial, text, boolean, timestamp, numeric, integer, pgEnum } from "drizzle-orm/pg-core";
import { organizationsTable } from "./core";

export const userRoleEnum = pgEnum("user_role", ["admin", "manager"]);

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").references(() => organizationsTable.id, { onDelete: "set null" }),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("manager"),
  salaryPercent: numeric("salary_percent", { precision: 5, scale: 2 }).default("0"),
  phone: text("phone"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type User = typeof usersTable.$inferSelect;
