import { useState } from "react";
import { useRoute, Link, useLocation } from "wouter";
import {
  useSupplierOrder, useUpdateSupplierOrder, useAddSupplierOrderItem,
  useUpdateSupplierOrderItem, useDeleteSupplierOrderItem, useProducts, useMe,
  useCreateReceipt, useWarehouses, useCreatePayment, useFinanceAccounts,
} from "@/lib/api";
import { ArrowLeft, Plus, Trash2, Pencil, Check, X, Package, Search, FileText, Wallet } from "lucide-react";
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
  const [, navigate] = useLocation();
  const id = parseInt(params?.id || "0");
  const { data: order, isLoading, refetch } = useSupplierOrder(id);
  const { data: productsData } = useProducts({ limit: 200 });
  const { data: currentUser } = useMe();
  const { data: warehouses = [] } = useWarehouses();
  const { data: financeAccounts = [] } = useFinanceAccounts();
  const { toast } = useToast();

  const updateMut = useUpdateSupplierOrder();
  const addItemMut = useAddSupplierOrderItem();
  const updateItemMut = useUpdateSupplierOrderItem();
  const deleteItemMut = useDeleteSupplierOrderItem();
  const createReceiptMut = useCreateReceipt();
  const createPaymentMut = useCreatePayment();

  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [editingHeader, setEditingHeader] = useState(false);
  const [headerForm, setHeaderForm] = useState({ comment: "", expectedDate: "", trackingNumber: "" });

  const [showAddItem, setShowAddItem] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [newItem, setNewItem] = useState({ nameSnapshot: "", articleSnapshot: "", quantity: "1", costPrice: "0" });

  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editItemForm, setEditItemForm] = useState({ nameSnapshot: "", articleSnapshot: "", quantity: "", costPrice: "" });

  // Receipt dialog
  const [showReceiptDialog, setShowReceiptDialog] = useState(false);
  const [receiptWarehouseId, setReceiptWarehouseId] = useState("");

  // Expense dialog
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [expenseAccountId, setExpenseAccountId] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseComment, setExpenseComment] = useState("");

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

  // ── Create receipt ──────────────────────────────────────────────
  function openReceiptDialog() {
    setReceiptWarehouseId((warehouses as any[])[0]?.id ? String((warehouses as any[])[0].id) : "");
    setShowReceiptDialog(true);
  }

  async function handleCreateReceipt() {
    if (!receiptWarehouseId) { toast({ title: "Выберите склад", variant: "destructive" }); return; }
    try {
      const receipt = await createReceiptMut.mutateAsync({
        supplierId: order.supplierId,
        warehouseId: parseInt(receiptWarehouseId),
        comment: `На основании заказа поставщику #${order.number}`,
        items: items.map((it: any) => ({
          productId: it.productId || null,
          nameSnapshot: it.nameSnapshot,
          articleSnapshot: it.articleSnapshot || "",
          quantity: it.quantity,
          costPrice: it.costPrice,
        })),
      });
      setShowReceiptDialog(false);
      toast({ title: `Приход #${receipt.number} создан`, description: "Перейти к приходу для его проведения" });
      navigate(`/warehouse/receipts/${receipt.id}`);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  // ── Create expense payment ──────────────────────────────────────────────
  function openExpenseDialog() {
    setExpenseAmount(String(totalCost));
    setExpenseComment(`Оплата по заказу поставщику #${order.number}${order.supplierName ? ` (${order.supplierName})` : ""}`);
    setExpenseAccountId((financeAccounts as any[])[0]?.id ? String((financeAccounts as any[])[0].id) : "");
    setShowExpenseDialog(true);
  }

  async function handleCreateExpense() {
    if (!expenseAccountId) { toast({ title: "Выберите счёт", variant: "destructive" }); return; }
    if (!expenseAmount || Number(expenseAmount) <= 0) { toast({ title: "Укажите сумму", variant: "destructive" }); return; }
    try {
      await createPaymentMut.mutateAsync({
        type: "expense",
        totalAmount: expenseAmount,
        comment: expenseComment,
        accountId: parseInt(expenseAccountId),
      });
      setShowExpenseDialog(false);
      toast({ title: "Расход создан", description: `${Number(expenseAmount).toLocaleString("ru-RU")} ₽ списано со счёта` });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <>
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
          {/* Receipt */}
          <button
            onClick={openReceiptDialog}
            disabled={items.length === 0}
            className="flex items-center gap-1.5 border border-border px-3 py-1.5 rounded-lg text-sm hover:bg-muted font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title={items.length === 0 ? "Добавьте позиции в заказ" : "Создать приход товара"}
          >
            <FileText size={14} className="text-green-600" /> Приход товара
          </button>
          {/* Expense */}
          <button
            onClick={openExpenseDialog}
            disabled={totalCost <= 0}
            className="flex items-center gap-1.5 border border-border px-3 py-1.5 rounded-lg text-sm hover:bg-muted font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title={totalCost <= 0 ? "Заказ на нулевую сумму" : "Создать расход денежных средств"}
          >
            <Wallet size={14} className="text-red-500" /> Расход ДС
          </button>
          {/* Status */}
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

          {/* Action cards */}
          <div className="border border-border rounded-xl p-4 bg-card shadow-sm space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Создать на основании</h3>
            <button
              onClick={openReceiptDialog}
              disabled={items.length === 0}
              className="w-full flex items-center gap-3 px-3 py-2.5 border border-border rounded-lg hover:bg-muted/50 transition-colors text-left disabled:opacity-40 disabled:cursor-not-allowed group"
            >
              <FileText size={16} className="text-green-600 shrink-0" />
              <div>
                <div className="text-sm font-medium">Приход товара</div>
                <div className="text-xs text-muted-foreground">Создать складской приход на основании позиций заказа</div>
              </div>
            </button>
            <button
              onClick={openExpenseDialog}
              disabled={totalCost <= 0}
              className="w-full flex items-center gap-3 px-3 py-2.5 border border-border rounded-lg hover:bg-muted/50 transition-colors text-left disabled:opacity-40 disabled:cursor-not-allowed group"
            >
              <Wallet size={16} className="text-red-500 shrink-0" />
              <div>
                <div className="text-sm font-medium">Расход ДС</div>
                <div className="text-xs text-muted-foreground">Зафиксировать оплату поставщику в финансах</div>
              </div>
            </button>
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

    {/* ── Receipt dialog ── */}
    {showReceiptDialog && (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/40" onClick={() => setShowReceiptDialog(false)} />
        <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-green-600" />
              <h2 className="text-base font-bold">Создать приход товара</h2>
            </div>
            <button onClick={() => setShowReceiptDialog(false)} className="text-muted-foreground hover:text-foreground">
              <X size={18} />
            </button>
          </div>
          <div className="p-5 space-y-4">
            <div className="bg-muted/40 rounded-lg p-3 text-sm">
              <p className="text-muted-foreground text-xs mb-1">Будет создан приход на основании</p>
              <p className="font-medium">Заказ #{order.number} · {items.length} поз. · {fmt(totalCost)} ₽</p>
              {order.supplierName && <p className="text-xs text-muted-foreground mt-0.5">{order.supplierName}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Склад <span className="text-destructive">*</span></label>
              <select
                className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={receiptWarehouseId}
                onChange={e => setReceiptWarehouseId(e.target.value)}
              >
                <option value="">— Выберите склад —</option>
                {(warehouses as any[]).map((w: any) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
            <div className="text-xs text-muted-foreground bg-blue-50 dark:bg-blue-950/30 rounded-lg p-3">
              Приход будет создан в статусе <strong>«Черновик»</strong>. Для зачисления товаров на склад откройте приход и нажмите «Провести».
            </div>
          </div>
          <div className="flex gap-3 px-5 py-4 border-t border-border bg-muted/20">
            <button onClick={() => setShowReceiptDialog(false)}
              className="flex-1 px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors">
              Отмена
            </button>
            <button
              onClick={handleCreateReceipt}
              disabled={!receiptWarehouseId || createReceiptMut.isPending}
              className="flex-1 px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors font-medium"
            >
              {createReceiptMut.isPending ? "Создание..." : "Создать приход"}
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── Expense dialog ── */}
    {showExpenseDialog && (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/40" onClick={() => setShowExpenseDialog(false)} />
        <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2">
              <Wallet size={16} className="text-red-500" />
              <h2 className="text-base font-bold">Расход денежных средств</h2>
            </div>
            <button onClick={() => setShowExpenseDialog(false)} className="text-muted-foreground hover:text-foreground">
              <X size={18} />
            </button>
          </div>
          <div className="p-5 space-y-4">
            <div className="bg-muted/40 rounded-lg p-3 text-sm">
              <p className="text-muted-foreground text-xs mb-1">На основании заказа</p>
              <p className="font-medium">#{order.number}{order.supplierName ? ` · ${order.supplierName}` : ""}</p>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Счёт списания <span className="text-destructive">*</span></label>
              <select
                className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={expenseAccountId}
                onChange={e => setExpenseAccountId(e.target.value)}
              >
                <option value="">— Выберите счёт —</option>
                {(financeAccounts as any[]).map((a: any) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {Number(a.balance).toLocaleString("ru-RU")} ₽
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Сумма, ₽ <span className="text-destructive">*</span></label>
              <input
                type="number" min="0" step="0.01"
                className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono"
                value={expenseAmount}
                onChange={e => setExpenseAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Комментарий</label>
              <input
                className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={expenseComment}
                onChange={e => setExpenseComment(e.target.value)}
              />
            </div>
          </div>
          <div className="flex gap-3 px-5 py-4 border-t border-border bg-muted/20">
            <button onClick={() => setShowExpenseDialog(false)}
              className="flex-1 px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors">
              Отмена
            </button>
            <button
              onClick={handleCreateExpense}
              disabled={!expenseAccountId || !expenseAmount || createPaymentMut.isPending}
              className="flex-1 px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors font-medium"
            >
              {createPaymentMut.isPending ? "Создание..." : "Создать расход"}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
