import { pgTable, serial, varchar, integer, jsonb, timestamp } from "drizzle-orm/pg-core";

export const trashItemsTable = pgTable("trash_items", {
  id: serial("id").primaryKey(),
  entityType: varchar("entity_type", { length: 50 }).notNull(),
  entityId: integer("entity_id").notNull(),
  entityNumber: varchar("entity_number", { length: 100 }),
  entityName: varchar("entity_name", { length: 255 }),
  entityData: jsonb("entity_data"),
  deletedAt: timestamp("deleted_at").defaultNow().notNull(),
  deletedBy: integer("deleted_by"),
  expiresAt: timestamp("expires_at").notNull(),
});

export type TrashItem = typeof trashItemsTable.$inferSelect;
