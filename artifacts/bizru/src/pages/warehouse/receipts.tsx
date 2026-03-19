import { useState, useRef, useEffect } from "react";
import { useReceipts, useCreateReceipt, usePostReceipt, useSuppliers, useWarehouses, useProducts, useDeleteReceipt, useMe } from "@/lib/api";
import { Link } from "wouter";
import { Plus, Send, FileText, Trash2, Search, X } from "lucide-react";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { QuickCreateSupplier, QuickCreateWarehouse } from "@/components/QuickCreate";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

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

  useEffect(() => { setQuery(item.nameSnapshot || ""); }, [item.productId]);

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

// ── Main page ─────────────────────────────────────────────────
export default function ReceiptsPage() {
  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useReceipts();
  const { data: suppliersData } = useSuppliers();
  const { data: warehouses } = useWarehouses();
  const { data: productsData } = useProducts({ limit: 2000 });
  const createMut = useCreateReceipt();
  const postMut = usePostReceipt();
  const deleteMut = useDeleteReceipt();
  const { toast } = useToast();

  const [modal, setModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [form, setForm] = useState({ supplierId: "", warehouseId: "", comment: "" });
  const [items, setItems] = useState<any[]>([
    { nameSnapshot: "", articleSnapshot: "", productId: null, quantity: "1", costPrice: "0" },
  ]);

  const receipts = data?.data ?? [];
  const suppliers = suppliersData?.data ?? [];
  const products: any[] = productsData?.data ?? [];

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

  async function handleCreate() {
    try {
      await createMut.mutateAsync({
        supplierId: form.supplierId ? parseInt(form.supplierId) : null,
        warehouseId: form.warehouseId ? parseInt(form.warehouseId) : null,
        comment: form.comment,
        items: items.filter(i => i.nameSnapshot).map(i => ({
          ...i,
          productId: i.productId || null,
          quantity: String(i.quantity),
          costPrice: String(i.costPrice),
        })),
      });
      refetch();
      setModal(false);
      setItems([{ nameSnapshot: "", articleSnapshot: "", productId: null, quantity: "1", costPrice: "0" }]);
      setForm({ supplierId: "", warehouseId: "", comment: "" });
      toast({ title: "Приход создан" });
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  async function handlePost(id: number) {
    try {
      await postMut.mutateAsync(id);
      refetch();
      toast({ title: "Приход проведён", description: "Остатки обновлены" });
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  async function handleConfirmDelete(_cascade: boolean) {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync({ id: deleteTarget.id });
      refetch();
      toast({ title: "Приход удалён и перемещён в корзину" });
      setDeleteTarget(null);
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  const total = items.reduce((s, i) => s + Number(i.quantity) * Number(i.costPrice), 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Приходы</h1>
          <p className="text-sm text-muted-foreground mt-1">Всего: {data?.total ?? 0}</p>
        </div>
        <button onClick={() => setModal(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Новый приход
        </button>
      </div>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Номер</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Дата</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Поставщик</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Статус</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Комментарий</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Сумма</th>
              <th className="w-24 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>}
            {!isLoading && receipts.length === 0 && (
              <tr><td colSpan={7} className="text-center py-16">
                <FileText size={40} className="mx-auto opacity-20 mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">Приходов нет</p>
              </td></tr>
            )}
            {receipts.map((r: any) => {
              const st = STATUS_LABEL[r.status] ?? { label: r.status, color: "bg-gray-100 text-gray-600" };
              return (
                <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/20 group">
                  <td className="px-4 py-3 font-mono font-medium text-primary">{r.number}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {format(new Date(r.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
                  </td>
                  <td className="px-4 py-3">
                    {r.supplierName && r.supplierId
                      ? <Link href="/suppliers" className="text-primary hover:underline font-medium text-sm">{r.supplierName}</Link>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${st.color}`}>{st.label}</span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.comment || "—"}</td>
                  <td className="px-4 py-3 text-right font-mono font-medium">{fmt(r.totalCost)} ₽</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      {r.status === "draft" && (
                        <button onClick={() => handlePost(r.id)} disabled={postMut.isPending}
                          className="flex items-center gap-1.5 text-xs bg-green-600 text-white px-2.5 py-1.5 rounded-lg hover:bg-green-700 disabled:opacity-50 font-medium">
                          <Send size={12} /> Провести
                        </button>
                      )}
                      {isAdmin && (
                        <button onClick={() => setDeleteTarget({ id: r.id, name: `Приход №${r.number}` })}
                          className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors opacity-0 group-hover:opacity-100">
                          <Trash2 size={14} />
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

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-lg font-bold">Новый приход</h2>
            </div>
            <div className="overflow-y-auto flex-1 p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Поставщик</label>
                  <div className="flex gap-1.5 items-center">
                    <select className="flex-1 border border-border rounded-lg px-3 py-2 text-sm bg-background"
                      value={form.supplierId} onChange={e => setForm(p => ({ ...p, supplierId: e.target.value }))}>
                      <option value="">Без поставщика</option>
                      {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <QuickCreateSupplier onCreated={s => setForm(p => ({ ...p, supplierId: String(s.id) }))} />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Склад</label>
                  <div className="flex gap-1.5 items-center">
                    <select className="flex-1 border border-border rounded-lg px-3 py-2 text-sm bg-background"
                      value={form.warehouseId} onChange={e => setForm(p => ({ ...p, warehouseId: e.target.value }))}>
                      <option value="">Без склада</option>
                      {(warehouses || []).map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                    </select>
                    <QuickCreateWarehouse onCreated={w => setForm(p => ({ ...p, warehouseId: String(w.id) }))} />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Комментарий</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={form.comment} onChange={e => setForm(p => ({ ...p, comment: e.target.value }))} />
              </div>

              {/* Items */}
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
                        <th className="text-left px-3 py-2 font-medium text-muted-foreground">Товар (поиск по названию / артикулу)</th>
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
                              value={item.quantity}
                              onChange={e => updateItem(idx, "quantity", e.target.value)} />
                          </td>
                          <td className="px-3 py-2">
                            <input type="number" min="0" step="0.01"
                              className="w-full text-right text-xs border border-border rounded px-2 py-1.5 bg-background"
                              value={item.costPrice}
                              onChange={e => updateItem(idx, "costPrice", e.target.value)} />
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
            <div className="p-6 border-t border-border flex justify-end gap-3">
              <button onClick={() => setModal(false)}
                className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleCreate} disabled={createMut.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                {createMut.isPending ? "Создание..." : "Создать приход"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && isAdmin && (
        <DeleteConfirmModal
          entityType="receipt"
          entityId={deleteTarget.id}
          entityName={deleteTarget.name}
          isDeleting={deleteMut.isPending}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleConfirmDelete}
        />
      )}
    </div>
  );
}
