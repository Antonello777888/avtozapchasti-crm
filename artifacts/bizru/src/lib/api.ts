import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

function apiUrl(path: string) {
  return `${BASE}${path}`;
}

function getHeaders(): HeadersInit {
  const token = localStorage.getItem("auth_token");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...options, headers: { ...getHeaders(), ...(options.headers ?? {}) } });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

async function get<T>(path: string, params?: Record<string, any>): Promise<T> {
  const qs = params ? "?" + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])) : "";
  return apiFetch<T>(apiUrl(path) + qs);
}

async function post<T>(path: string, body?: any): Promise<T> {
  return apiFetch<T>(apiUrl(path), { method: "POST", body: body ? JSON.stringify(body) : undefined });
}

async function put<T>(path: string, body?: any): Promise<T> {
  return apiFetch<T>(apiUrl(path), { method: "PUT", body: body ? JSON.stringify(body) : undefined });
}

async function del<T>(path: string, body?: any): Promise<T> {
  return apiFetch<T>(apiUrl(path), {
    method: "DELETE",
    body: body ? JSON.stringify(body) : undefined,
  });
}

// ── Exported helpers for use in standalone pages ──────────────────────────────
export const apiGet = <T>(path: string, params?: Record<string, any>) => get<T>(path, params);
export const apiPost = <T>(path: string, body?: any) => post<T>(path, body);
export const apiPut = <T>(path: string, body?: any) => put<T>(path, body);
export const apiDel = <T>(path: string) => del<T>(path);

// ── Orders ──────────────────────────────────────────────
export function useOrders(params?: Record<string, any>) {
  return useQuery({ queryKey: ["orders", params], queryFn: () => get<any>("/orders", params) });
}
export function useOrder(id: number) {
  return useQuery({ queryKey: ["orders", id], queryFn: () => get<any>(`/orders/${id}`), enabled: !!id });
}
export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/orders", data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useUpdateOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: any }) => put<any>(`/orders/${id}`, data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useAddOrderItem() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, data }: { orderId: number; data: any }) => post<any>(`/orders/${orderId}/items`, data), onSuccess: (_, { orderId }) => { qc.invalidateQueries({ queryKey: ["orders", orderId] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); qc.invalidateQueries({ queryKey: ["products"] }); } });
}
export function useUpdateOrderItem() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, itemId, data }: { orderId: number; itemId: number; data: any }) => put<any>(`/orders/${orderId}/items/${itemId}`, data), onSuccess: (_, { orderId }) => { qc.invalidateQueries({ queryKey: ["orders", orderId] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); qc.invalidateQueries({ queryKey: ["products"] }); } });
}
export function useDeleteOrderItem() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, itemId }: { orderId: number; itemId: number }) => del<any>(`/orders/${orderId}/items/${itemId}`), onSuccess: (_, { orderId }) => { qc.invalidateQueries({ queryKey: ["orders", orderId] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useRealizeOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, data }: { orderId: number; data: any }) => post<any>(`/orders/${orderId}/realize`, data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useAddOrderPayment() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, data }: { orderId: number; data: any }) => post<any>(`/orders/${orderId}/payments`, data), onSuccess: (_, { orderId }) => { qc.invalidateQueries({ queryKey: ["orders", orderId] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useAddOrderExtra() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, data }: { orderId: number; data: any }) => post<any>(`/orders/${orderId}/extras`, data), onSuccess: (_, { orderId }) => { qc.invalidateQueries({ queryKey: ["orders", orderId] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useReturnOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, data }: { orderId: number; data: any }) => post<any>(`/orders/${orderId}/return`, data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useDeleteOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, selectedGroups }: {
      id: number;
      selectedGroups?: {
        realizations?: boolean;
        returns?: boolean;
        payments?: boolean;
        supplierOrders?: boolean;
        extras?: boolean;
      };
    }) => del<any>(`/orders/${id}`, { selectedGroups }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["finance-accounts"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
export function useDeletePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, paymentId }: { orderId: number; paymentId: number }) =>
      apiFetch<any>(`${BASE}/orders/${orderId}/payments/${paymentId}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["finance-accounts"] }); },
  });
}
export function useDeleteRealization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, realizationId }: { orderId: number; realizationId: number }) =>
      apiFetch<any>(`${BASE}/orders/${orderId}/realizations/${realizationId}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["stock"] }); },
  });
}
export function useDeleteReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, returnId }: { orderId: number; returnId: number }) =>
      apiFetch<any>(`${BASE}/orders/${orderId}/returns/${returnId}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["stock"] }); },
  });
}
export function useDeleteOrderExtra() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, extraId }: { orderId: number; extraId: number }) =>
      apiFetch<any>(`${BASE}/orders/${orderId}/extras/${extraId}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); },
  });
}

// ── Clients ──────────────────────────────────────────────
export function useClients(params?: Record<string, any>) {
  return useQuery({ queryKey: ["clients", params], queryFn: () => get<any>("/clients", params) });
}
export function useClient(id: number) {
  return useQuery({ queryKey: ["clients", id], queryFn: () => get<any>(`/clients/${id}`), enabled: !!id });
}
export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/clients", data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["clients"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useUpdateClient() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: any }) => put<any>(`/clients/${id}`, data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["clients"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useDeleteClient() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, cascade }: { id: number; cascade?: boolean }) => del<any>(`/clients/${id}${cascade ? "?cascade=true" : ""}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["clients"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useBulkDeleteClients() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (ids: number[]) => apiFetch<any>(apiUrl("/clients/bulk"), { method: "DELETE", body: JSON.stringify({ ids }) }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["clients"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export async function downloadClientTemplate() {
  const token = localStorage.getItem("auth_token");
  const res = await fetch(apiUrl("/clients/template"), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error("Ошибка загрузки шаблона");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "clients_template.xlsx"; a.click(); URL.revokeObjectURL(url);
}
export async function exportClients() {
  const token = localStorage.getItem("auth_token");
  const res = await fetch(apiUrl("/clients/export"), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error("Ошибка экспорта");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "clients_export.xlsx"; a.click(); URL.revokeObjectURL(url);
}
export async function importClients(file: File): Promise<{ created: number; skipped: number }> {
  const token = localStorage.getItem("auth_token");
  const fd = new FormData(); fd.append("file", file);
  const res = await fetch(apiUrl("/clients/import"), { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: fd });
  if (!res.ok) { const t = await res.text(); throw new Error(t || "Ошибка импорта"); }
  return res.json();
}

// ── Suppliers ──────────────────────────────────────────────
export function useSuppliers(params?: Record<string, any>) {
  return useQuery({ queryKey: ["suppliers", params], queryFn: () => get<any>("/suppliers", params) });
}
export function useCreateSupplier() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/suppliers", data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["suppliers"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useUpdateSupplier() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: any }) => put<any>(`/suppliers/${id}`, data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["suppliers"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useDeleteSupplier() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, cascade }: { id: number; cascade?: boolean }) => del<any>(`/suppliers/${id}${cascade ? "?cascade=true" : ""}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["suppliers"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}

// ── Products ──────────────────────────────────────────────
export function useProducts(params?: Record<string, any>) {
  return useQuery({ queryKey: ["products", params], queryFn: () => get<any>("/products", params) });
}
export function useProduct(id: number | string | null) {
  return useQuery({ queryKey: ["product", id], queryFn: () => get<any>(`/products/${id}`), enabled: !!id });
}
export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/products", data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["products"] }); qc.invalidateQueries({ queryKey: ["stock"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: any }) => put<any>(`/products/${id}`, data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["products"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id }: { id: number; cascade?: boolean }) => del<any>(`/products/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["products"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useBulkDeleteProducts() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (ids: number[]) => apiFetch<any>(apiUrl("/products/bulk"), { method: "DELETE", body: JSON.stringify({ ids }) }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["products"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export async function downloadProductTemplate() {
  const token = localStorage.getItem("auth_token");
  const res = await fetch(apiUrl("/products/template"), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error("Ошибка загрузки шаблона");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "products_template.xlsx"; a.click(); URL.revokeObjectURL(url);
}
export async function exportProducts() {
  const token = localStorage.getItem("auth_token");
  const res = await fetch(apiUrl("/products/export"), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error("Ошибка экспорта");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "products_export.xlsx"; a.click(); URL.revokeObjectURL(url);
}
export async function importProducts(file: File): Promise<{ created: number; skipped: number }> {
  const token = localStorage.getItem("auth_token");
  const fd = new FormData(); fd.append("file", file);
  const res = await fetch(apiUrl("/products/import"), { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: fd });
  if (!res.ok) { const t = await res.text(); throw new Error(t || "Ошибка импорта"); }
  return res.json();
}

// ── Warehouse ──────────────────────────────────────────────
export function useWarehouses() {
  return useQuery({ queryKey: ["warehouses"], queryFn: () => get<any[]>("/warehouses") });
}
export function useCreateWarehouse() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/warehouses", data), onSuccess: () => qc.invalidateQueries({ queryKey: ["warehouses"] }) });
}
export function useSetDefaultWarehouse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => post<any>(`/warehouses/${id}/set-default`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["warehouses"] }); qc.invalidateQueries({ queryKey: ["warehouses-all"] }); },
  });
}
export function useDeleteStock() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => del(`/stock/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["stock"] }) });
}
export function useUnits() {
  return useQuery({ queryKey: ["units"], queryFn: () => get<any[]>("/units") });
}
export function useStock(params?: Record<string, any>) {
  return useQuery({ queryKey: ["stock", params], queryFn: () => get<any[]>("/stock", params) });
}
export function useReceipts(params?: Record<string, any>) {
  return useQuery({ queryKey: ["receipts", params], queryFn: () => get<any>("/receipts", params) });
}
export function useReceipt(id: number) {
  return useQuery({ queryKey: ["receipts", id], queryFn: () => get<any>(`/receipts/${id}`), enabled: !!id });
}
export function useCreateReceipt() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/receipts", data), onSuccess: () => qc.invalidateQueries({ queryKey: ["receipts"] }) });
}
export function usePostReceipt() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => post<any>(`/receipts/${id}/post`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["receipts"] }); qc.invalidateQueries({ queryKey: ["stock"] }); } });
}
export function useUpdateReceipt() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, ...data }: any) => put<any>(`/receipts/${id}`, data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["receipts"] }); qc.invalidateQueries({ queryKey: ["stock"] }); } });
}
export function useMovements(params?: Record<string, any>) {
  return useQuery({ queryKey: ["movements", params], queryFn: () => get<any>("/movements", params) });
}
export function useDeleteMovement() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => del<any>(`/movements/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["movements"] }) });
}
export function useClearMovements() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => del<any>("/movements/all"), onSuccess: () => qc.invalidateQueries({ queryKey: ["movements"] }) });
}

// ── Finance ──────────────────────────────────────────────
export function useFinanceAccounts() {
  return useQuery({ queryKey: ["finance-accounts"], queryFn: () => get<any[]>("/finance/accounts") });
}
export function useCreateFinanceAccount() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/finance/accounts", data), onSuccess: () => qc.invalidateQueries({ queryKey: ["finance-accounts"] }) });
}
export function useFinancePayments(params?: Record<string, any>) {
  return useQuery({ queryKey: ["finance-payments", params], queryFn: () => get<any>("/finance/payments", params) });
}
export function useFinanceSummary(params?: Record<string, any>) {
  return useQuery({ queryKey: ["finance-summary", params], queryFn: () => get<any>("/finance/summary", params) });
}
export function useCreatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => post<any>("/finance/payments", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["finance-payments"] });
      qc.invalidateQueries({ queryKey: ["finance-accounts"] });
      qc.invalidateQueries({ queryKey: ["finance-summary"] });
    },
  });
}
export function useTransfer() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/finance/transfer", data), onSuccess: () => { qc.invalidateQueries({ queryKey: ["finance-accounts"] }); qc.invalidateQueries({ queryKey: ["finance-payments"] }); } });
}
export function useFinanceAccount(id: number) {
  return useQuery({ queryKey: ["finance-accounts", id], queryFn: () => get<any>(`/finance/accounts/${id}`), enabled: !!id });
}
export function useAccountTransactions(accountId: number, params?: Record<string, any>) {
  return useQuery({ queryKey: ["finance-payments", { accountId, ...params }], queryFn: () => get<any>("/finance/payments", { accountId, limit: 100, ...params }), enabled: !!accountId });
}
export function useDeleteFinanceAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => del<any>(`/finance/accounts/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["finance-accounts"] }); qc.invalidateQueries({ queryKey: ["finance-summary"] }); },
  });
}
export function useDeleteFinancePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => del<any>(`/finance/payments/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["finance-payments"] }); qc.invalidateQueries({ queryKey: ["finance-accounts"] }); qc.invalidateQueries({ queryKey: ["finance-summary"] }); },
  });
}

// ── Supplier orders ──────────────────────────────────────────────
export function useSupplierOrders(params?: Record<string, any>) {
  return useQuery({ queryKey: ["supplier-orders", params], queryFn: () => get<any>("/supplier-orders", params) });
}
export function useSupplierOrder(id: number) {
  return useQuery({ queryKey: ["supplier-orders", id], queryFn: () => get<any>(`/supplier-orders/${id}`), enabled: !!id });
}
export function useCreateSupplierOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/supplier-orders", data), onSuccess: () => qc.invalidateQueries({ queryKey: ["supplier-orders"] }) });
}
export function useUpdateSupplierOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: any }) => put<any>(`/supplier-orders/${id}`, data), onSuccess: () => qc.invalidateQueries({ queryKey: ["supplier-orders"] }) });
}
export function useAddSupplierOrderItem() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, data }: { orderId: number; data: any }) => post<any>(`/supplier-orders/${orderId}/items`, data), onSuccess: (_, { orderId }) => qc.invalidateQueries({ queryKey: ["supplier-orders", orderId] }) });
}
export function useUpdateSupplierOrderItem() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, itemId, data }: { orderId: number; itemId: number; data: any }) => put<any>(`/supplier-orders/${orderId}/items/${itemId}`, data), onSuccess: (_, { orderId }) => qc.invalidateQueries({ queryKey: ["supplier-orders", orderId] }) });
}
export function useDeleteSupplierOrderItem() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ orderId, itemId }: { orderId: number; itemId: number }) => del<any>(`/supplier-orders/${orderId}/items/${itemId}`), onSuccess: (_, { orderId }) => qc.invalidateQueries({ queryKey: ["supplier-orders", orderId] }) });
}

export function useDeleteSupplierOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id }: { id: number; cascade?: boolean }) => del<any>(`/supplier-orders/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["supplier-orders"] }); qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}
export function useDeleteReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, removeStockItemIds = [] }: { id: number; removeStockItemIds?: number[] }) =>
      del<any>(`/receipts/${id}`, { removeStockItemIds }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["receipts"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
export function useDeleteWriteoff() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id }: { id: number; cascade?: boolean }) => del<any>(`/writeoffs/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["writeoffs"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); } });
}

export function useLinkedDocuments(entityType: string | null, entityId: number | null) {
  const paths: Record<string, string> = {
    client: "clients", supplier: "suppliers", product: "products",
    supplier_order: "supplier-orders", receipt: "receipts", writeoff: "writeoffs",
  };
  const path = entityType ? paths[entityType] : null;
  return useQuery({
    queryKey: ["linked-docs", entityType, entityId],
    queryFn: () => get<any>(`/${path}/${entityId}/linked-documents`),
    enabled: !!path && !!entityId,
  });
}

// ── Trash ──────────────────────────────────────────────
export function useTrash(type?: string) {
  return useQuery({ queryKey: ["trash", type], queryFn: () => get<any[]>("/trash", type ? { type } : undefined) });
}
export function useClearTrash() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => del<any>("/trash"), onSuccess: () => qc.invalidateQueries({ queryKey: ["trash"] }) });
}
export function useDeleteTrashItem() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => del<any>(`/trash/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["trash"] }) });
}
export function useRestoreTrashItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => post<any>(`/trash/${id}/restore`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trash"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["supplier-orders"] });
      qc.invalidateQueries({ queryKey: ["clients"] });
      qc.invalidateQueries({ queryKey: ["suppliers"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["receipts"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

// ── Reports ──────────────────────────────────────────────
export function useDashboard(params?: Record<string, any>) {
  return useQuery({ queryKey: ["dashboard", params], queryFn: () => get<any>("/reports/dashboard", params) });
}
export function usePnL(params?: Record<string, any>) {
  return useQuery({ queryKey: ["pnl", params], queryFn: () => get<any>("/reports/pnl", params) });
}
export function useSalaryReport(params?: Record<string, any>) {
  return useQuery({ queryKey: ["salary-report", params], queryFn: () => get<any[]>("/reports/salary", params) });
}
export function useStockReport() {
  return useQuery({ queryKey: ["stock-report"], queryFn: () => get<any>("/reports/stock") });
}
export function useTopProducts(params?: Record<string, any>) {
  return useQuery({ queryKey: ["top-products", params], queryFn: () => get<any[]>("/reports/top-products", params) });
}

// ── Organizations ──────────────────────────────────────────────
export function useOrganizations() {
  return useQuery({ queryKey: ["organizations"], queryFn: () => get<any[]>("/organizations") });
}
export function useDeleteOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => del(`/organizations/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["organizations"] }),
  });
}

// ── Auth ──────────────────────────────────────────────
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => get<any>("/auth/me"),
    retry: false,
    staleTime: 60_000,
  });
}

// ── Modules ──────────────────────────────────────────────
export function useModules() {
  return useQuery({ queryKey: ["modules"], queryFn: () => get<any[]>("/modules") });
}
export function useUpdateModule() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: string; data: any }) => put<any>(`/modules/${id}`, data), onSuccess: () => qc.invalidateQueries({ queryKey: ["modules"] }) });
}

// ── Users ──────────────────────────────────────────────
export function useUsers() {
  return useQuery({ queryKey: ["users"], queryFn: () => get<any[]>("/users") });
}
export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (data: any) => post<any>("/users", data), onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }) });
}
export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: any }) => put<any>(`/users/${id}`, data), onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }) });
}
export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => del<any>(`/users/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }) });
}

// ── Delete requests ──────────────────────────────────────────────
export function useDeleteRequests(params?: { status?: string }) {
  return useQuery({ queryKey: ["delete-requests", params], queryFn: () => get<any[]>("/delete-requests", params) });
}
export function useDeleteRequestsCount() {
  return useQuery({ queryKey: ["delete-requests-count"], queryFn: () => get<any>("/delete-requests/count"), refetchInterval: 30_000 });
}
export function useCreateDeleteRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { entityType: string; entityId: number; entityDescription: string; reason?: string }) =>
      post<any>("/delete-requests", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["delete-requests"] }),
  });
}
export function useApproveDeleteRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: number; note?: string }) => put<any>(`/delete-requests/${id}/approve`, { note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["delete-requests"] });
      qc.invalidateQueries({ queryKey: ["delete-requests-count"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["clients"] });
      qc.invalidateQueries({ queryKey: ["suppliers"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["receipts"] });
      qc.invalidateQueries({ queryKey: ["supplier-orders"] });
      qc.invalidateQueries({ queryKey: ["writeoffs"] });
      qc.invalidateQueries({ queryKey: ["finance-accounts"] });
      qc.invalidateQueries({ queryKey: ["finance-payments"] });
      qc.invalidateQueries({ queryKey: ["finance-summary"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
export function useRejectDeleteRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: number; note?: string }) => put<any>(`/delete-requests/${id}/reject`, { note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["delete-requests"] });
      qc.invalidateQueries({ queryKey: ["delete-requests-count"] });
    },
  });
}
