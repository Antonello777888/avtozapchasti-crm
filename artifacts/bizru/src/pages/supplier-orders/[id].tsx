import { useState } from "react";
import { useRoute, Link } from "wouter";
import {
  useSupplierOrder, useUpdateSupplierOrder, useAddSupplierOrderItem,
  useUpdateSupplierOrderItem, useDeleteSupplierOrderItem, useProducts, useMe,
} from "@/lib/api";
import { ArrowLeft, Plus, Trash2, Pencil, Check, X, Package, Search } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  draft: { label: "Черновик", color: "bg-gray-100 text-gray-600" },
  sent: { label: "Отправлен", color: "bg-blue-100 text-blue-700" },
  confirmed: { label: "Подтверждён", color: "bg-purple-100 text-purple-700" },
  in_transit: { label: "В пути", color: "bg-orange-100 text-orange-700" },
  received: { label: "Получен", color: "bg-green-100 text-green-700" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-500" },
};

const EDITABLE_STATUSES = ["draft", "sent", "confirmed"];

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function SupplierOrderDetailPage() {
  const [, params] = useRoute("/supplier-orders/:id");
  const id = parseInt(params?.id || "0");
  const { data: order, isLoading, refetch } = useSupplierOrder(id);
  const { data: productsData } = useProducts({ limit: 200 });
  const { data: currentUser } = useMe();
  const { toast } = useToast();

  const updateMut = useUpdateSupplierOrder();
  const addItemMut = useAddSupplierOrderItem();
  const updateItemMut = useUpdateSupplierOrderItem();
  const deleteItemMut = useDeleteSupplierOrderItem();

  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [editingHeader, setEditingHeader] = useState(false);
  const [headerForm, setHeaderForm] = useState({ comment: "", expectedDate: "", trackingNumber: "" });

  const [showAddItem, setShowAddItem] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [newItem, setNewItem] = useState({ nameSnapshot: "", articleSnapshot: "", quantity: "1", costPrice: "0" });

  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editItemForm, setEditItemForm] = useState({ nameSnapshot: "", articleSnapshot: "", quantity: "", costPrice: "" });

  const products = productsData?.data ?? [];
  const filteredProducts = productSearch.length > 1
    ? products.filter((p: any) =>
        p.name?.toLowerCase().includes(productSearch.toLowerCase()) ||
        p.article?.toLowerCase().includes(productSearch.toLowerCase())
      ).slice(0, 8)
    : [];

  if (isLoading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Загрузка...</div>;
  if (!order) return <div className="text-center py-16 text-muted-foreground">Заказ не найден</div>;

  const st = STATUS_LABELS[order.status] ?? { label: order.status, color: "bg-gray-100 text-gray-600" };
  const canEdit = EDITABLE_STATUSES.includes(order.status);
  const items = order.items ?? [];
  const totalCost = items.reduce((s: number, i: any) => s + Number(i.total || 0), 0);

  async function handleChangeStatus(status: string) {
    try {
      await updateMut.mutateAsync({ id, data: { status } });
      refetch();
      setShowStatusMenu(false);
      toast({ title: "Статус обновлён" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  function startEditHeader() {
    setHeaderForm({
      comment: order.comment || "",
      expectedDate: order.expectedDate ? format(new Date(order.expectedDate), "yyyy-MM-dd") : "",
      trackingNumber: order.trackingNumber || "",
    });
    setEditingHeader(true);
  }

  async function handleSaveHeader() {
    try {
      await updateMut.mutateAsync({
        id,
        data: {
          comment: headerForm.comment,
          expectedDate: headerForm.expectedDate || null,
          trackingNumber: headerForm.trackingNumber,
        },
      });
      refetch();
      setEditingHeader(false);
      toast({ title: "Заказ обновлён" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  function selectProduct(p: any) {
    setNewItem(prev => ({ ...prev, nameSnapshot: p.name, articleSnapshot: p.article || "", costPrice: p.costPrice || "0" }));
    setProductSearch(p.name);
  }

  async function handleAddItem() {
    if (!newItem.nameSnapshot.trim()) { toast({ title: "Укажите название товара", variant: "destructive" }); return; }
    try {
      await addItemMut.mutateAsync({ orderId: id, data: newItem });
      refetch();
      setShowAddItem(false);
      setNewItem({ nameSnapshot: "", articleSnapshot: "", quantity: "1", costPrice: "0" });
      setProductSearch("");
      toast({ title: "Позиция добавлена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  function startEditItem(item: any) {
    setEditingItemId(item.id);
    setEditItemForm({ nameSnapshot: item.nameSnapshot, articleSnapshot: item.articleSnapshot || "", quantity: item.quantity, costPrice: item.costPrice });
  }

  async function handleSaveItem() {
    if (!editingItemId) return;
    try {
      await updateItemMut.mutateAsync({ orderId: id, itemId: editingItemId, data: editItemForm });
      refetch();
      setEditingItemId(null);
      toast({ title: "Позиция обновлена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleDeleteItem(itemId: number) {
    if (!confirm("Удалить позицию из заказа?")) return;
    try {
      await deleteItemMut.mutateAsync({ orderId: id, itemId });
      refetch();
      toast({ title: "Позиция удалена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <Link href="/supplier-orders" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold font-mono">Заказ поставщику #{order.number}</h1>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${st.color}`}>{st.label}</span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {format(new Date(order.createdAt), "dd MMMM yyyy, HH:mm", { locale: ru })}
            {order.supplierName && ` · ${order.supplierName}`}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <div className="relative">
            <button onClick={() => setShowStatusMenu(!showStatusMenu)}
              className="flex items-center gap-1.5 border border-border px-3 py-1.5 rounded-lg text-sm hover:bg-muted font-medium">
              Статус <span className="text-muted-foreground">▾</span>
            </button>
            {showStatusMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowStatusMenu(false)} />
                <div className="absolute right-0 top-full mt-1 w-48 bg-background border border-border rounded-lg shadow-lg z-20">
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <button key={k} onClick={() => handleChangeStatus(k)}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors first:rounded-t-lg last:rounded-b-lg flex items-center gap-2 ${order.status === k ? "font-semibold" : ""}`}>
                      <span className={`w-2 h-2 rounded-full ${v.color.split(" ")[0].replace("text-", "bg-")}`} />
                      {v.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: items */}
        <div className="lg:col-span-2 space-y-5">
          <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-muted/30">
              <h2 className="font-semibold">Позиции заказа</h2>
              {canEdit && (
                <button onClick={() => setShowAddItem(!showAddItem)}
                  className="flex items-center gap-1.5 text-sm text-primary hover:underline">
                  <Plus size={14} /> Добавить
                </button>
              )}
            </div>

            {showAddItem && (
              <div className="p-4 border-b border-border bg-blue-50/50 dark:bg-blue-950/20">
                <div className="grid grid-cols-1 gap-2 mb-2">
                  <div className="relative">
                    <div className="relative">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        className="w-full pl-8 border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                        placeholder="Поиск товара..."
                        value={productSearch}
                        onChange={e => { setProductSearch(e.target.value); setNewItem(p => ({ ...p, nameSnapshot: e.target.value })); }}
                      />
                    </div>
                    {filteredProducts.length > 0 && (
                      <div className="absolute top-full left-0 right-0 bg-background border border-border rounded-lg shadow-lg z-30 max-h-40 overflow-y-auto mt-1">
                        {filteredProducts.map((p: any) => (
                          <button key={p.id} onMouseDown={() => selectProduct(p)}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted">
                            <div className="font-medium">{p.name}</div>
                            {p.article && <div className="text-xs text-muted-foreground font-mono">{p.article}</div>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <input className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background font-mono" placeholder="Артикул"
                    value={newItem.articleSnapshot} onChange={e => setNewItem(p => ({ ...p, articleSnapshot: e.target.value }))} />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-muted-foreground">Кол-во</label>
                      <input type="number" className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                        value={newItem.quantity} onChange={e => setNewItem(p => ({ ...p, quantity: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Закупочная цена</label>
                      <input type="number" className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                        value={newItem.costPrice} onChange={e => setNewItem(p => ({ ...p, costPrice: e.target.value }))} />
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => { setShowAddItem(false); setProductSearch(""); }} className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
                  <button onClick={handleAddItem} disabled={addItemMut.isPending}
                    className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50">
                    Добавить
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Товар</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-20">Кол.</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-28">Цена</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-28">Сумма</th>
                    {canEdit && <th className="w-16 px-2 py-3"></th>}
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 && (
                    <tr><td colSpan={5} className="text-center py-8 text-muted-foreground text-sm">Нет позиций</td></tr>
                  )}
                  {items.map((item: any) => {
                    const isEditing = editingItemId === item.id;
                    const qty = isEditing ? editItemForm.quantity : item.quantity;
                    const price = isEditing ? editItemForm.costPrice : item.costPrice;
                    const total = Number(qty) * Number(price);
                    return (
                      <tr key={item.id} className={`border-b border-border last:border-0 ${isEditing ? "bg-blue-50/50 dark:bg-blue-950/10" : "hover:bg-muted/20"}`}>
                        <td className="px-4 py-2.5">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input className="w-full border border-border rounded px-2 py-0.5 text-sm bg-background"
                                value={editItemForm.nameSnapshot} onChange={e => setEditItemForm(p => ({ ...p, nameSnapshot: e.target.value }))} />
                              <input className="w-full border border-border rounded px-2 py-0.5 text-xs bg-background font-mono"
                                placeholder="Артикул" value={editItemForm.articleSnapshot} onChange={e => setEditItemForm(p => ({ ...p, articleSnapshot: e.target.value }))} />
                            </div>
                          ) : (
                            <>
                              <div className="font-medium">{item.nameSnapshot}</div>
                              {item.articleSnapshot && <div className="text-xs text-muted-foreground font-mono mt-0.5">{item.articleSnapshot}</div>}
                            </>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {isEditing
                            ? <input type="number" min="0.001" step="any" className="w-16 border border-border rounded px-2 py-0.5 text-sm bg-background text-right"
                                value={editItemForm.quantity} onChange={e => setEditItemForm(p => ({ ...p, quantity: e.target.value }))} />
                            : item.quantity}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {isEditing
                            ? <input type="number" min="0" step="any" className="w-24 border border-border rounded px-2 py-0.5 text-sm bg-background text-right font-mono"
                                value={editItemForm.costPrice} onChange={e => setEditItemForm(p => ({ ...p, costPrice: e.target.value }))} />
                            : fmt(item.costPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-medium">{fmt(total)}</td>
                        {canEdit && (
                          <td className="px-2 py-2.5 text-center">
                            {isEditing ? (
                              <div className="flex items-center gap-1 justify-center">
                                <button onClick={handleSaveItem} disabled={updateItemMut.isPending} className="text-green-600 hover:text-green-700">
                                  <Check size={14} />
                                </button>
                                <button onClick={() => setEditingItemId(null)} className="text-muted-foreground hover:text-foreground">
                                  <X size={14} />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 justify-center">
                                <button onClick={() => startEditItem(item)} className="text-muted-foreground hover:text-primary">
                                  <Pencil size={13} />
                                </button>
                                <button onClick={() => handleDeleteItem(item.id)} className="text-muted-foreground hover:text-destructive">
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                {items.length > 0 && (
                  <tfoot className="border-t-2 border-border bg-muted/30">
                    <tr>
                      <td colSpan={3} className="px-4 py-3 text-right font-semibold text-sm">Итого:</td>
                      <td className="px-3 py-3 text-right font-mono font-bold">{fmt(totalCost)} ₽</td>
                      {canEdit && <td />}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <div className="space-y-4">
          {/* Info card */}
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Информация</h3>
              {!editingHeader && (
                <button onClick={startEditHeader} className="text-muted-foreground hover:text-primary" title="Редактировать">
                  <Pencil size={13} />
                </button>
              )}
            </div>

            {editingHeader ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Ожидаемая дата</label>
                  <input type="date" className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                    value={headerForm.expectedDate} onChange={e => setHeaderForm(p => ({ ...p, expectedDate: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Трек-номер</label>
                  <input className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                    placeholder="Номер отслеживания..."
                    value={headerForm.trackingNumber} onChange={e => setHeaderForm(p => ({ ...p, trackingNumber: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Комментарий</label>
                  <textarea className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background resize-none" rows={2}
                    value={headerForm.comment} onChange={e => setHeaderForm(p => ({ ...p, comment: e.target.value }))} />
                </div>
                <div className="flex gap-2">
                  <button onClick={handleSaveHeader} disabled={updateMut.isPending}
                    className="flex-1 px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50">
                    {updateMut.isPending ? "..." : "Сохранить"}
                  </button>
                  <button onClick={() => setEditingHeader(false)} className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted">
                    Отмена
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">Поставщик</span>
                  <p className="font-medium">{order.supplierName || "—"}</p>
                  {order.supplierPhone && <p className="text-xs text-muted-foreground">{order.supplierPhone}</p>}
                </div>
                {order.expectedDate && (
                  <div>
                    <span className="text-xs text-muted-foreground">Ожидаемая дата</span>
                    <p className="font-medium">{format(new Date(order.expectedDate), "dd.MM.yyyy", { locale: ru })}</p>
                  </div>
                )}
                {order.trackingNumber && (
                  <div>
                    <span className="text-xs text-muted-foreground">Трек-номер</span>
                    <p className="font-mono font-medium">{order.trackingNumber}</p>
                  </div>
                )}
                {order.comment && (
                  <div>
                    <span className="text-xs text-muted-foreground">Комментарий</span>
                    <p className="text-sm">{order.comment}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Financial summary */}
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Итого</h3>
            <div className="text-2xl font-bold font-mono">{fmt(totalCost)} ₽</div>
            <div className="text-xs text-muted-foreground mt-1">{items.length} поз.</div>
          </div>

          {!canEdit && (
            <div className="border border-yellow-200 rounded-xl p-4 bg-yellow-50/50 dark:bg-yellow-950/20">
              <p className="text-xs text-yellow-700">
                <strong>Редактирование ограничено.</strong><br />
                Заказ в статусе «{st.label}». Изменить позиции можно только для заказов в статусах: Черновик, Отправлен, Подтверждён.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
