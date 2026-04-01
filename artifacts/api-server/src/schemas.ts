import { z } from "zod/v4";
import { createInsertSchema } from "drizzle-zod";
import {
  usersTable,
  clientsTable,
  suppliersTable,
  customerOrdersTable,
  customerOrderItemsTable,
  financeAccountsTable,
  productsTable,
  warehousesTable,
  unitsTable,
} from "@workspace/db/schema";

// ── Users ──────────────────────────────────────────────

export const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(4),
  role: z.enum(["admin", "manager"]).default("manager"),
  salaryPercent: z.coerce.number().min(0).max(100).default(0),
});

export const updateUserSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(1).optional(),
  password: z.string().min(4).optional(),
  role: z.enum(["admin", "manager"]).optional(),
  isActive: z.boolean().optional(),
  salaryPercent: z.coerce.number().min(0).max(100).optional(),
});

// ── Clients ────────────────────────────────────────────

const phoneSchema = z.object({
  phone: z.string().min(1),
  label: z.string().optional(),
});

const emailSchema = z.object({
  email: z.string().min(1),
  label: z.string().optional(),
});

const vehicleSchema = z.object({
  make: z.string().min(1),
  model: z.string().optional(),
  year: z.coerce.number().int().optional(),
  vin: z.string().optional(),
  bodyNumber: z.string().optional(),
  notes: z.string().optional(),
});

export const createClientSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["retail", "wholesale", "online"]).default("retail"),
  comment: z.string().optional(),
  noOrder: z.boolean().default(false),
  prepaymentOnly: z.boolean().default(false),
  phones: z.array(phoneSchema).default([]),
  emails: z.array(emailSchema).default([]),
  vehicles: z.array(vehicleSchema).default([]),
});

export const updateClientSchema = createClientSchema.partial();

export const bulkDeleteSchema = z.object({
  ids: z.array(z.coerce.number().int()).min(1),
});

// ── Suppliers ──────────────────────────────────────────

export const createSupplierSchema = z.object({
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional(),
  terms: z.string().optional(),
  deliveryDays: z.coerce.number().int().optional(),
  inn: z.string().optional(),
  address: z.string().optional(),
});

export const updateSupplierSchema = createSupplierSchema.partial();

// ── Orders ─────────────────────────────────────────────

const orderItemSchema = z.object({
  productId: z.coerce.number().int().optional(),
  articleSnapshot: z.string().optional(),
  brandSnapshot: z.string().optional(),
  nameSnapshot: z.string().min(1),
  quantity: z.coerce.number().positive(),
  retailPrice: z.coerce.number().min(0),
  costPrice: z.coerce.number().min(0).optional(),
  notes: z.string().optional(),
});

export const createOrderSchema = z.object({
  clientId: z.coerce.number().int().optional(),
  organizationId: z.coerce.number().int().optional(),
  managerId: z.coerce.number().int().optional(),
  comment: z.string().optional(),
  internalNote: z.string().optional(),
  items: z.array(orderItemSchema).default([]),
});

export const updateOrderSchema = z.object({
  status: z.enum(["new", "in_work", "issued", "cancelled", "return", "issued_to_realize", "invoiced", "debt", "realized_not_issued"]).optional(),
  comment: z.string().optional(),
  internalNote: z.string().optional(),
  clientId: z.coerce.number().int().nullable().optional(),
  managerId: z.coerce.number().int().nullable().optional(),
  organizationId: z.coerce.number().int().nullable().optional(),
});

export const addOrderItemSchema = orderItemSchema;

export const updateOrderItemSchema = z.object({
  quantity: z.coerce.number().positive().optional(),
  retailPrice: z.coerce.number().min(0).optional(),
  costPrice: z.coerce.number().min(0).optional(),
  notes: z.string().optional(),
  warehouseId: z.coerce.number().int().nullable().optional(),
});

export const realizeOrderSchema = z.object({
  itemIds: z.array(z.coerce.number().int()).optional(),
  warehouseId: z.coerce.number().int(),
  comment: z.string().optional(),
});

export const returnOrderSchema = z.object({
  itemIds: z.array(z.coerce.number().int()).optional(),
  returnToStock: z.boolean().default(false),
  warehouseId: z.coerce.number().int().optional(),
  reason: z.string().optional(),
});

export const orderPaymentSchema = z.object({
  type: z.enum(["income", "expense"]).default("income"),
  totalAmount: z.coerce.number().positive(),
  comment: z.string().optional(),
  items: z.array(z.object({
    accountId: z.coerce.number().int(),
    amount: z.coerce.number().positive(),
  })).min(1),
});

export const orderExtraSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.coerce.number().positive(),
  description: z.string().min(1),
});

// ── Finance ────────────────────────────────────────────

export const createAccountSchema = z.object({
  organizationId: z.coerce.number().int().optional(),
  name: z.string().min(1),
  type: z.enum(["cash", "terminal", "bank"]),
  balance: z.coerce.number().default(0),
});

export const updateAccountSchema = z.object({
  name: z.string().min(1).optional(),
  type: z.enum(["cash", "terminal", "bank"]).optional(),
  isActive: z.boolean().optional(),
});

export const createPaymentSchema = z.object({
  type: z.enum(["income", "expense"]).default("expense"),
  totalAmount: z.coerce.number().positive(),
  comment: z.string().min(1),
  accountId: z.coerce.number().int().optional(),
});

export const createTransferSchema = z.object({
  fromAccountId: z.coerce.number().int(),
  toAccountId: z.coerce.number().int(),
  amount: z.coerce.number().positive(),
  comment: z.string().optional(),
});

// ── Warehouse ──────────────────────────────────────────

export const createWarehouseSchema = z.object({
  name: z.string().min(1),
  address: z.string().optional(),
  organizationId: z.coerce.number().int().optional(),
});

export const updateWarehouseSchema = z.object({
  name: z.string().min(1).optional(),
  address: z.string().optional(),
  organizationId: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const createUnitSchema = z.object({
  name: z.string().min(1),
  shortName: z.string().min(1),
  isDefault: z.boolean().default(false),
});

export const updateUnitSchema = z.object({
  name: z.string().min(1).optional(),
  shortName: z.string().min(1).optional(),
  isDefault: z.boolean().optional(),
});

export const createProductSchema = z.object({
  article: z.string().optional(),
  brand: z.string().optional(),
  name: z.string().min(1),
  unitId: z.coerce.number().int().optional(),
  description: z.string().optional(),
  retailPrice: z.coerce.number().min(0).optional(),
  costPrice: z.coerce.number().min(0).optional(),
  receiveToWarehouse: z.boolean().optional(),
  receiveWarehouseId: z.coerce.number().int().optional(),
  receiveQuantity: z.coerce.number().positive().optional(),
  receiveCostPrice: z.coerce.number().min(0).optional(),
});

export const updateProductSchema = z.object({
  article: z.string().optional(),
  brand: z.string().optional(),
  name: z.string().min(1).optional(),
  unitId: z.coerce.number().int().nullable().optional(),
  description: z.string().optional(),
  retailPrice: z.coerce.number().min(0).optional(),
  costPrice: z.coerce.number().min(0).optional(),
});

const receiptItemSchema = z.object({
  productId: z.coerce.number().int().optional(),
  nameSnapshot: z.string().optional(),
  articleSnapshot: z.string().optional(),
  brandSnapshot: z.string().optional(),
  quantity: z.coerce.number().positive(),
  costPrice: z.coerce.number().min(0),
});

export const createReceiptSchema = z.object({
  supplierId: z.coerce.number().int().optional(),
  organizationId: z.coerce.number().int().optional(),
  warehouseId: z.coerce.number().int(),
  comment: z.string().optional(),
  items: z.array(receiptItemSchema).min(1),
});

export const updateReceiptSchema = z.object({
  supplierId: z.coerce.number().int().optional(),
  warehouseId: z.coerce.number().int().optional(),
  comment: z.string().optional(),
  items: z.array(receiptItemSchema).optional(),
});

export const createWriteoffSchema = z.object({
  warehouseId: z.coerce.number().int(),
  reason: z.string().optional(),
  items: z.array(z.object({
    productId: z.coerce.number().int(),
    quantity: z.coerce.number().positive(),
  })).min(1),
});

export const createMovementSchema = z.object({
  fromWarehouseId: z.coerce.number().int(),
  toWarehouseId: z.coerce.number().int(),
  comment: z.string().optional(),
  items: z.array(z.object({
    productId: z.coerce.number().int(),
    quantity: z.coerce.number().positive(),
  })).min(1),
});

// ── Modules ────────────────────────────────────────────

export const updateModuleSchema = z.object({
  isEnabled: z.boolean(),
});

// ── Delete Requests ────────────────────────────────────

export const createDeleteRequestSchema = z.object({
  entityType: z.string().min(1),
  entityId: z.coerce.number().int(),
  entityDescription: z.string().optional(),
  reason: z.string().optional(),
});

// ── Supplier Orders ────────────────────────────────────

export const createSupplierOrderSchema = z.object({
  supplierId: z.coerce.number().int(),
  organizationId: z.coerce.number().int().optional(),
  comment: z.string().optional(),
  items: z.array(z.object({
    productId: z.coerce.number().int().optional(),
    nameSnapshot: z.string().min(1),
    articleSnapshot: z.string().optional(),
    brandSnapshot: z.string().optional(),
    quantity: z.coerce.number().positive(),
    costPrice: z.coerce.number().min(0),
  })).default([]),
});

export const updateSupplierOrderSchema = z.object({
  status: z.enum(["draft", "sent", "confirmed", "received", "cancelled"]).optional(),
  comment: z.string().optional(),
});
