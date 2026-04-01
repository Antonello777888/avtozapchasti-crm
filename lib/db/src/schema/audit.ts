import { pgTable, serial, text, integer, timestamp, json, pgEnum } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const auditLogTable = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  changes: json("changes").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const deleteRequestStatusEnum = pgEnum("delete_request_status", ["pending", "approved", "rejected"]);

export const deleteRequestsTable = pgTable("delete_requests", {
  id: serial("id").primaryKey(),
  requestedBy: integer("requested_by").references(() => usersTable.id, { onDelete: "set null" }),
  reviewedBy: integer("reviewed_by").references(() => usersTable.id, { onDelete: "set null" }),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id").notNull(),
  entityDescription: text("entity_description"),
  reason: text("reason"),
  status: deleteRequestStatusEnum("status").notNull().default("pending"),
  reviewNote: text("review_note"),
  requestedAt: timestamp("requested_at").notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at"),
});

export type AuditLog = typeof auditLogTable.$inferSelect;
export type DeleteRequest = typeof deleteRequestsTable.$inferSelect;
