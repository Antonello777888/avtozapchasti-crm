import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, useDeleteWriteoff, useMe } from "@/lib/api";
import { Plus, Trash2, Search, Package, Minus, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";
import { QuickCreateWarehouse } from "@/components/QuickCreate";

function useWriteoffs(page: number) {
  return useQuery({ queryKey: ["writeoffs", page], queryFn: () => apiGet("/writeoffs", {page, limit:30}) });
}
function useWarehouses() {
  return useQuery({ queryKey: ["warehouses"], queryFn: () => apiGet("/warehouses") });
}
function useProductSearch(q: string) {
  return useQuery({
    queryKey: ["products-search", q], enabled: q.length > 1,
    queryFn: () => apiGet("/products", {search: q, limit: 8}),
  });
}
function useCreateWriteoff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: any) => apiPost("/writeoffs", d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["writeoffs"] }); qc.invalidateQueries({ queryKey: ["stock"] }); },
  });
}

const MOVEMENT_LABELS: Record<string, string> = {
  receipt: "Приход", realization: "Реализация", return: "Возврат",
  write_off: "Списание", adjustment: "Корректировка", transfer_in: "Перемещение (вход)", transfer_out: "Перемещение (выход)",
};

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function WriteoffsPage() {
  const [page] = useState(1);
  const [modal, setModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [requestDeleteTarget, setRequestDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [warehouseId, setWarehouseId] = useState("");
  const [reason, setReason] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const { toast } = useToast();

  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data: writeoffs, isLoading, refetch } = useWriteoffs(page);
  const { data: warehouseList = [] } = useWarehouses();
  const { data: searchResult } = useProductSearch(productSearch);
  const createMut = useCreateWriteoff();
  const deleteMut = useDeleteWriteoff();

  const list = (writeoffs as any)?.data ?? [];

  function addProduct(p: any) {
    if (items.find(i => i.productId === p.id)) { setShowDropdown(false); setProductSearch(""); return; }
    setItems(prev => [...prev, { productId: p.id, name: p.name, article: p.article, brand: p.brand, quantity: 1 }]);
    setProductSearch(""); setShowDropdown(false);
  }

  function removeItem(idx: number) { setItems(prev => prev.filter((_, i) => i !== idx)); }
  function setQty(idx: number, v: number) { setItems(prev => prev.map((it, i) => i === idx ? { ...it, quantity: v } : it)); }

  async function handleConfirmDelete(_cascade: boolean) {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync({ id: deleteTarget.id });
      refetch();
      toast({ title: "Списание удалено и перемещено в корзину" });
      setDeleteTarget(null);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleSubmit() {
    if (!warehouseId) toast({ title: "Выберите склад", variant: "destructive" }); return;
    if (!items.length) toast({ title: "Добавьте позиции", variant: "destructive" }); return;
    try {
      const res = await createMut.mutateAsync({ warehouseId: parseInt(warehouseId), reason: reason || "Списание", items: items.map(i => ({ productId: i.productId, quantity: i.quantity })) });
      toast({ title: `Списано ${(res as any).count} позиций` });
      setModal(false); setItems([]); setWarehouseId(""); setReason("");
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Списания</h1>
          <p className="text-sm text-muted-foreground mt-1">Списание товаров со склада</p>
        </div>
        <button onClick={() => setModal(true)} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Новое списание
        </button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Загрузка...</div>
      ) : list.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Minus size={40} className="mx-auto opacity-20 mb-3" />
          <p className="font-medium">Списаний нет</p>
          <p className="text-sm mt-1">Создайте первое списание</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/40">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Дата</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Товар</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Артикул</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Склад</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Кол-во</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Причина</th>
                <th className="w-12 px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {list.map((m: any) => (
                <tr key={m.id} className="border-b border-border last:border-0 hover:bg-muted/20 group">
                  <td className="px-4 py-3 text-muted-foreground text-xs">{formatDate(m.createdAt)}</td>
                  <td className="px-4 py-3 font-medium">{m.productName || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground font-mono text-xs">{m.productArticle || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{m.warehouseName || "—"}</td>
                  <td className="px-4 py-3 text-right font-semibold text-red-600">−{m.quantity}</td>
                  <td className="px-4 py-3 text-muted-foreground">{m.notes || "—"}</td>
                  <td className="px-4 py-3">
                    {isAdmin ? (
                      <button onClick={() => setDeleteTarget({ id: m.id, name: m.productName || `Списание #${m.id}` })}
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors opacity-0 group-hover:opacity-100">
                        <Trash2 size={14} />
                      </button>
                    ) : (
                      <button onClick={() => setRequestDeleteTarget({ id: m.id, name: `Списание #${m.id}` })}
                        className="p-1.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 rounded transition-colors opacity-0 group-hover:opacity-100">
                        <Send size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-background z-10">
              <h2 className="text-lg font-bold">Новое списание</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Склад *</label>
                <div className="flex gap-1.5 items-center">
                  <select className="flex-1 border border-border rounded-lg px-3 py-2 text-sm bg-background"
                    value={warehouseId} onChange={e => setWarehouseId(e.target.value)}>
                    <option value="">Выберите склад</option>
                    {(warehouseList as any[]).map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                  <QuickCreateWarehouse onCreated={w => setWarehouseId(String(w.id))} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Причина списания</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={reason} onChange={e => setReason(e.target.value)} placeholder="Брак, утилизация, порча..." />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Позиции</label>
                <div className="relative mb-3">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    className="w-full border border-border rounded-lg pl-9 pr-4 py-2 text-sm bg-background"
                    placeholder="Поиск товара по артикулу или названию..."
                    value={productSearch}
                    onChange={e => { setProductSearch(e.target.value); setShowDropdown(true); }}
                    onFocus={() => setShowDropdown(true)}
                  />
                  {showDropdown && productSearch.length > 1 && (
                    <div className="absolute z-10 mt-1 w-full border border-border rounded-lg bg-background shadow-lg max-h-48 overflow-y-auto">
                      {((searchResult as any)?.data ?? []).length === 0 ? (
                        <div className="px-4 py-3 text-sm text-muted-foreground">Не найдено</div>
                      ) : (
                        (searchResult as any)?.data?.map((p: any) => (
                          <button key={p.id} onClick={() => addProduct(p)}
                            className="w-full text-left px-4 py-2.5 hover:bg-muted text-sm flex justify-between items-center">
                            <span className="font-medium">{p.name}</span>
                            <span className="text-xs text-muted-foreground font-mono">{p.article}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {items.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground border border-dashed border-border rounded-lg">
                    <Package size={24} className="mx-auto opacity-20 mb-2" />
                    <p className="text-sm">Добавьте товары для списания</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {items.map((it, idx) => (
                      <div key={idx} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{it.name}</div>
                          <div className="text-xs text-muted-foreground font-mono">{it.article}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => setQty(idx, Math.max(0.001, it.quantity - 1))} className="w-7 h-7 border border-border rounded flex items-center justify-center hover:bg-muted text-lg font-medium">−</button>
                          <input type="number" min="0.001" step="1"
                            className="w-16 text-center border border-border rounded px-2 py-1 text-sm bg-background"
                            value={it.quantity} onChange={e => setQty(idx, Math.max(0.001, parseFloat(e.target.value) || 0))} />
                          <button onClick={() => setQty(idx, it.quantity + 1)} className="w-7 h-7 border border-border rounded flex items-center justify-center hover:bg-muted text-lg font-medium">+</button>
                        </div>
                        <button onClick={() => removeItem(idx)} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3 sticky bottom-0 bg-background">
              <button onClick={() => setModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleSubmit} disabled={createMut.isPending || !items.length || !warehouseId}
                className="px-4 py-2 text-sm bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 disabled:opacity-50 font-medium">
                {createMut.isPending ? "Списание..." : `Списать ${items.length > 0 ? `(${items.length} поз.)` : ""}`}
              </button>
            </div>
          </div>
        </div>
      )}
      {deleteTarget && isAdmin && (
        <DeleteConfirmModal
          entityType="writeoff"
          entityId={deleteTarget.id}
          entityName={deleteTarget.name}
          isDeleting={deleteMut.isPending}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleConfirmDelete}
        />
      )}
      {requestDeleteTarget && (
        <RequestDeleteModal
          entityType="writeoff"
          entityId={requestDeleteTarget.id}
          entityDescription={requestDeleteTarget.name}
          onClose={() => setRequestDeleteTarget(null)}
        />
      )}
    </div>
  );
}
