import { useState, useRef, useEffect } from "react";
import {
  useReceipts, useCreateReceipt, useSuppliers, useWarehouses,
  useProducts, useDeleteReceipt, useMe, useReceipt, useUpdateReceipt,
} from "@/lib/api";
import { Link } from "wouter";
import { Plus, FileText, Trash2, Search, X, Pencil, AlertCircle, Send } from "lucide-react";
import { ReceiptDeleteModal } from "@/components/ReceiptDeleteModal";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";
import { QuickCreateSupplier, QuickCreateWarehouse } from "@/components/QuickCreate";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { SortableHeader, ResetSortButton, SortState, nextSort, sortItems } from "@/components/SortableHeader";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  draft: { label: "Черновик", color: "bg-gray-100 text-gray-600" },
  posted: { label: "Проведён", color: "bg-green-100 text-green-700" },
  cancelled: { label: "Отменён", color: "bg-red-100 text-red-700" },
};

const fmt = (n: any) =>
  Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ── Per-row product search ────────────────────────────────────
function ProductSearchCell({ item, products, onSelect, onChangeName }: {
  item: any;
  products: any[];
  onSelect: (p: any) => void;
  onChangeName: (name: string) => void;
}) {
  const [query, setQuery] = useState(item.nameSnapshot || "");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(item.nameSnapshot || ""); }, [item.productId, item.nameSnapshot]);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = q.length >= 1
    ? products.filter(p =>
        p.name?.toLowerCase().includes(q) ||
        (p.article && p.article.toLowerCase().includes(q))
      ).slice(0, 12)
    : [];

  function handleSelect(p: any) {
    setQuery(p.name);
    setOpen(false);
    onSelect(p);
  }
  function handleChange(val: string) {
    setQuery(val);
    onChangeName(val);
    setOpen(val.trim().length >= 1);
  }
  function handleClear() {
    setQuery("");
    onChangeName("");
    onSelect({ id: null, name: "", article: "", costPrice: "0" });
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <input
          className="w-full text-xs border border-border rounded px-2 py-1.5 pl-6 pr-6 bg-background"
          value={query}
          onChange={e => handleChange(e.target.value)}
          onFocus={() => { if (query.trim().length >= 1) setOpen(true); }}
          placeholder="Поиск по названию или артикулу…"
        />
        {query && (
          <button type="button" onClick={handleClear}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
            <X size={10} />
          </button>
        )}
      </div>
      {item.productId && (
        <div className="text-[10px] text-muted-foreground mt-0.5 truncate pl-1">
          {item.articleSnapshot ? `Арт: ${item.articleSnapshot}` : "Товар привязан"}
        </div>
      )}
      {open && filtered.length > 0 && (
        <div className="absolute left-0 top-full mt-0.5 w-full min-w-64 bg-background border border-border rounded-lg shadow-xl z-[200] max-h-48 overflow-y-auto">
          {filtered.map(p => (
            <button key={p.id} type="button"
              onMouseDown={e => { e.preventDefault(); handleSelect(p); }}
              className="w-full text-left px-3 py-2 hover:bg-muted border-b border-border/50 last:border-0 text-xs">
              <div className="font-medium truncate">{p.name}</div>
              <div className="text-muted-foreground flex gap-2 mt-0.5">
                {p.article && <span className="font-mono">Арт: {p.article}</span>}
                {p.costPrice && <span>{Number(p.costPrice).toLocaleString("ru-RU")} ₽</span>}
              </div>
            </button>
          ))}
        </div>
      )}
      {open && q.length >= 1 && filtered.length === 0 && (
        <div className="absolute left-0 top-full mt-0.5 w-full bg-background border border-border rounded-lg shadow-xl z-[200] px-3 py-2 text-xs text-muted-foreground">
          Ничего не найдено
        </div>
      )}
    </div>
  );
}

// ── Receipt form modal (create or edit) ───────────────────────
function ReceiptModal({ mode, receiptId, suppliers, warehouses, products, onClose, onSuccess }: {
  mode: "create" | "edit";
  receiptId?: number;
  suppliers: any[];
  warehouses: any[];
  products: any[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { data: existing, isLoading: loadingExisting } = useReceipt(receiptId ?? 0);
  const createMut = useCreateReceipt();
  const updateMut = useUpdateReceipt();
  const { toast } = useToast();

  const [form, setForm] = useState({ supplierId: "", warehouseId: "", comment: "" });
  const [items, setItems] = useState<any[]>([
    { nameSnapshot: "", articleSnapshot: "", productId: null, quantity: "1", costPrice: "0" },
  ]);
  const [loaded, setLoaded] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Auto-select warehouse: single → auto-pick; multiple → pick default if set
  useEffect(() => {
    if (mode === "create" && !loaded) {
      const activeWarehouses = warehouses.filter(w => w.isActive !== false);
      if (activeWarehouses.length === 1) {
        setForm(p => ({ ...p, warehouseId: String(activeWarehouses[0].id) }));
      } else {
        const def = activeWarehouses.find((w: any) => w.isDefault);
        if (def) setForm(p => ({ ...p, warehouseId: String(def.id) }));
      }
    }
  }, [warehouses, mode, loaded]);

  useEffect(() => {
    if (mode === "edit" && existing && !loaded) {
      setForm({
        supplierId: existing.supplierId ? String(existing.supplierId) : "",
        warehouseId: existing.warehouseId ? String(existing.warehouseId) : "",
        comment: existing.comment || "",
      });
      if (existing.items?.length > 0) {
        setItems(existing.items.map((it: any) => ({
          productId: it.productId || null,
          nameSnapshot: it.nameSnapshot || it.productName || "",
          articleSnapshot: it.articleSnapshot || it.productArticle || "",
          quantity: String(it.quantity),
          costPrice: String(it.costPrice),
        })));
      }
      setLoaded(true);
    }
  }, [existing, mode, loaded]);

  function addItem() {
    setItems(p => [...p, { nameSnapshot: "", articleSnapshot: "", productId: null, quantity: "1", costPrice: "0" }]);
  }
  function removeItem(idx: number) { setItems(p => p.filter((_, i) => i !== idx)); }
  function updateItem(idx: number, field: string, value: any) {
    setItems(p => p.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  }
  function selectProduct(idx: number, product: any) {
    setItems(p => p.map((it, i) => i === idx ? {
      ...it,
      productId: product.id || null,
      nameSnapshot: product.name || "",
      articleSnapshot: product.article || "",
      costPrice: String(product.costPrice || "0"),
    } : it));
  }

  const total = items.reduce((s, i) => s + Number(i.quantity) * Number(i.costPrice), 0);
  const isPending = createMut.isPending || updateMut.isPending;

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!form.supplierId) errs.supplierId = "Выберите поставщика";
    if (!form.warehouseId) errs.warehouseId = "Выберите склад";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;
    const payload = {
      supplierId: form.supplierId ? parseInt(form.supplierId) : null,
      warehouseId: form.warehouseId ? parseInt(form.warehouseId) : null,
      comment: form.comment,
      items: items.filter(i => i.nameSnapshot).map(i => ({
        ...i,
        productId: i.productId || null,
        quantity: String(i.quantity),
        costPrice: String(i.costPrice),
      })),
    };
    try {
      if (mode === "create") {
        await createMut.mutateAsync(payload);
        toast({ title: "Приход создан и проведён" });
      } else {
        await updateMut.mutateAsync({ id: receiptId, ...payload });
        toast({ title: "Приход обновлён" });
      }
      onSuccess();
      onClose();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <h2 className="text-lg font-bold">
            {mode === "create" ? "Новый приход" : `Редактирование прихода`}
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X size={18} /></button>
        </div>

        {mode === "edit" && loadingExisting ? (
          <div className="flex-1 flex items-center justify-center p-12 text-muted-foreground">Загрузка...</div>
        ) : (
          <div className="overflow-y-auto flex-1 p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Поставщик <span className="text-destructive">*</span>
                </label>
                <div className="flex gap-1.5 items-start">
                  <div className="flex-1">
                    <select
                      className={`w-full border rounded-lg px-3 py-2 text-sm bg-background ${errors.supplierId ? "border-destructive" : "border-border"}`}
                      value={form.supplierId}
                      onChange={e => { setForm(p => ({ ...p, supplierId: e.target.value })); setErrors(p => ({ ...p, supplierId: "" })); }}>
                      <option value="">Выберите поставщика</option>
                      {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    {errors.supplierId && (
                      <div className="flex items-center gap-1 text-xs text-destructive mt-1">
                        <AlertCircle size={11} />{errors.supplierId}
                      </div>
                    )}
                  </div>
                  <QuickCreateSupplier onCreated={s => { setForm(p => ({ ...p, supplierId: String(s.id) })); setErrors(p => ({ ...p, supplierId: "" })); }} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Склад <span className="text-destructive">*</span>
                </label>
                <div className="flex gap-1.5 items-start">
                  <div className="flex-1">
                    <select
                      className={`w-full border rounded-lg px-3 py-2 text-sm bg-background ${errors.warehouseId ? "border-destructive" : "border-border"}`}
                      value={form.warehouseId}
                      onChange={e => { setForm(p => ({ ...p, warehouseId: e.target.value })); setErrors(p => ({ ...p, warehouseId: "" })); }}>
                      <option value="">Выберите склад</option>
                      {(warehouses || []).map((w: any) => (
                        <option key={w.id} value={w.id}>
                          {w.name}{w.isDefault ? " (по умолчанию)" : ""}
                        </option>
                      ))}
                    </select>
                    {errors.warehouseId && (
                      <div className="flex items-center gap-1 text-xs text-destructive mt-1">
                        <AlertCircle size={11} />{errors.warehouseId}
                      </div>
                    )}
                  </div>
                  <QuickCreateWarehouse onCreated={w => { setForm(p => ({ ...p, warehouseId: String(w.id) })); setErrors(p => ({ ...p, warehouseId: "" })); }} />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Комментарий</label>
              <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                value={form.comment} onChange={e => setForm(p => ({ ...p, comment: e.target.value }))} />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium">Позиции</label>
                <button onClick={addItem} className="text-xs text-primary hover:underline font-medium">
                  + Добавить позицию
                </button>
              </div>
              <div className="border border-border rounded-lg overflow-visible">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Товар</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-20">Кол-во</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-28">Себест., ₽</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-24">Сумма, ₽</th>
                      <th className="w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={idx} className="border-t border-border">
                        <td className="px-3 py-2">
                          <ProductSearchCell
                            item={item}
                            products={products}
                            onSelect={p => selectProduct(idx, p)}
                            onChangeName={name => updateItem(idx, "nameSnapshot", name)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" min="0.001" step="0.001"
                            className="w-full text-right text-xs border border-border rounded px-2 py-1.5 bg-background"
                            value={item.quantity} onChange={e => updateItem(idx, "quantity", e.target.value)} />
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" min="0" step="0.01"
                            className="w-full text-right text-xs border border-border rounded px-2 py-1.5 bg-background"
                            value={item.costPrice} onChange={e => updateItem(idx, "costPrice", e.target.value)} />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-medium">
                          {(Number(item.quantity) * Number(item.costPrice)).toLocaleString("ru-RU", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-2 py-2 text-center">
                          {items.length > 1 && (
                            <button onClick={() => removeItem(idx)}
                              className="text-muted-foreground hover:text-destructive p-0.5">
                              <X size={13} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-muted/30 border-t border-border">
                    <tr>
                      <td colSpan={3} className="px-3 py-2 text-sm font-semibold text-right">Итого:</td>
                      <td className="px-3 py-2 text-right font-mono font-bold">{fmt(total)} ₽</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        <div className="p-6 border-t border-border flex justify-end gap-3">
          <button onClick={onClose}
            className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
          <button onClick={handleSubmit} disabled={isPending || (mode === "edit" && loadingExisting)}
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
            {isPending ? "Сохранение..." : mode === "create" ? "Создать приход" : "Сохранить изменения"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────
export default function ReceiptsPage() {
  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useReceipts();
  const { data: suppliersData } = useSuppliers();
  const { data: warehouses } = useWarehouses();
  const { data: productsData } = useProducts({ limit: 2000 });
  const deleteMut = useDeleteReceipt();
  const { toast } = useToast();
  const [sort, setSort] = useState<SortState>({ key: null, dir: null });

  const [createModal, setCreateModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteReceiptId, setDeleteReceiptId] = useState<number | null>(null);
  const [requestDeleteTarget, setRequestDeleteTarget] = useState<{ id: number; number: string } | null>(null);

  const { data: deleteReceiptData } = useReceipt(deleteReceiptId ?? 0);

  const receiptsRaw = data?.data ?? [];
  const suppliers = suppliersData?.data ?? [];
  const products: any[] = productsData?.data ?? [];

  const onSort = (key: string) => setSort(prev => nextSort(prev, key));
  const receipts = sortItems(receiptsRaw, sort, (r: any, key) => {
    switch (key) {
      case "number": return r.number ?? "";
      case "date": return new Date(r.createdAt).getTime();
      case "supplier": return r.supplierName ?? "";
      case "warehouse": return r.warehouseName ?? "";
      case "status": return r.status ?? "";
      case "total": return Number(r.totalCost || 0);
      default: return "";
    }
  });

  async function handleConfirmDelete(removeStockItemIds: number[]) {
    if (!deleteReceiptId) return;
    try {
      await deleteMut.mutateAsync({ id: deleteReceiptId, removeStockItemIds });
      refetch();
      const msg = removeStockItemIds.length > 0
        ? `Приход удалён, ${removeStockItemIds.length} тов. сняты с остатков`
        : "Приход удалён и перемещён в корзину";
      toast({ title: msg });
      setDeleteReceiptId(null);
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Приходы</h1>
          <p className="text-sm text-muted-foreground mt-1">Всего: {data?.total ?? 0}</p>
        </div>
        <button onClick={() => setCreateModal(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Новый приход
        </button>
      </div>

      <div className="flex gap-2">
        <ResetSortButton sort={sort} onReset={() => setSort({ key: null, dir: null })} />
      </div>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <SortableHeader label="Номер" sortKey="number" sort={sort} onSort={onSort} />
              <SortableHeader label="Дата" sortKey="date" sort={sort} onSort={onSort} />
              <SortableHeader label="Поставщик" sortKey="supplier" sort={sort} onSort={onSort} />
              <SortableHeader label="Склад" sortKey="warehouse" sort={sort} onSort={onSort} />
              <SortableHeader label="Статус" sortKey="status" sort={sort} onSort={onSort} />
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Комментарий</th>
              <SortableHeader label="Сумма" sortKey="total" sort={sort} onSort={onSort} align="right" />
              <th className="w-24 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>}
            {!isLoading && receipts.length === 0 && (
              <tr><td colSpan={8} className="text-center py-16">
                <FileText size={40} className="mx-auto opacity-20 mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">Приходов нет</p>
              </td></tr>
            )}
            {receipts.map((r: any) => {
              const st = STATUS_LABEL[r.status] ?? { label: r.status, color: "bg-gray-100 text-gray-600" };
              return (
                <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/20 group">
                  <td className="px-4 py-3">
                    <Link
                      href={`/warehouse/receipts/${r.id}`}
                      className="font-mono font-semibold text-primary hover:underline">
                      {r.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {format(new Date(r.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
                  </td>
                  <td className="px-4 py-3">
                    {r.supplierName && r.supplierId
                      ? <Link href="/suppliers" className="text-primary hover:underline font-medium text-sm">{r.supplierName}</Link>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {r.warehouseName || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${st.color}`}>{st.label}</span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.comment || "—"}</td>
                  <td className="px-4 py-3 text-right font-mono font-medium">{fmt(r.totalCost)} ₽</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setEditId(r.id)}
                        className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded transition-colors"
                        title="Редактировать">
                        <Pencil size={14} />
                      </button>
                      {isAdmin ? (
                        <button onClick={() => setDeleteReceiptId(r.id)}
                          className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors"
                          title="Удалить приход">
                          <Trash2 size={14} />
                        </button>
                      ) : (
                        <button onClick={() => setRequestDeleteTarget({ id: r.id, number: r.number ?? String(r.id) })}
                          className="p-1.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 rounded transition-colors"
                          title="Запросить удаление">
                          <Send size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {createModal && (
        <ReceiptModal
          mode="create"
          suppliers={suppliers}
          warehouses={warehouses ?? []}
          products={products}
          onClose={() => setCreateModal(false)}
          onSuccess={refetch}
        />
      )}

      {editId !== null && (
        <ReceiptModal
          mode="edit"
          receiptId={editId}
          suppliers={suppliers}
          warehouses={warehouses ?? []}
          products={products}
          onClose={() => setEditId(null)}
          onSuccess={refetch}
        />
      )}

      {requestDeleteTarget && (
        <RequestDeleteModal
          entityType="receipt"
          entityId={requestDeleteTarget.id}
          entityDescription={`Приходная накладная #${requestDeleteTarget.number}`}
          onClose={() => setRequestDeleteTarget(null)}
        />
      )}

      {deleteReceiptId !== null && isAdmin && (() => {
        const r = (data?.data ?? []).find((x: any) => x.id === deleteReceiptId);
        const items = (deleteReceiptData as any)?.items ?? [];
        return (
          <ReceiptDeleteModal
            receiptId={deleteReceiptId}
            receiptNumber={r?.number ?? deleteReceiptId}
            receiptStatus={(deleteReceiptData as any)?.status ?? r?.status ?? ""}
            warehouseName={(deleteReceiptData as any)?.warehouseName ?? r?.warehouseName}
            items={items.map((i: any) => ({
              id: i.id,
              productId: i.productId,
              productName: i.productName || i.nameSnapshot || "—",
              productArticle: i.productArticle || i.articleSnapshot || "",
              quantity: i.quantity,
              costPrice: i.costPrice,
            }))}
            isDeleting={deleteMut.isPending}
            onClose={() => setDeleteReceiptId(null)}
            onDelete={handleConfirmDelete}
          />
        );
      })()}
    </div>
  );
}
