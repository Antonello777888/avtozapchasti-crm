import { useState } from "react";
import { useRoute } from "wouter";
import { useOrder, useUpdateOrder, useAddOrderItem, useDeleteOrderItem, useRealizeOrder, useAddOrderPayment, useWarehouses, useFinanceAccounts, useProducts } from "@/lib/api";
import { ArrowLeft, Plus, Trash2, CreditCard, Send, RotateCcw, Package, ChevronDown } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: "Новый", color: "bg-blue-100 text-blue-700" },
  in_progress: { label: "В работе", color: "bg-yellow-100 text-yellow-700" },
  waiting_supply: { label: "Ждёт поставки", color: "bg-orange-100 text-orange-700" },
  ready: { label: "Готов", color: "bg-purple-100 text-purple-700" },
  issued: { label: "Выдан", color: "bg-green-100 text-green-700" },
  return: { label: "Возврат", color: "bg-red-100 text-red-700" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-600" },
};

const ITEM_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "Ожидает", color: "bg-gray-100 text-gray-600" },
  realized: { label: "Выдан", color: "bg-green-100 text-green-700" },
  returned: { label: "Возврат", color: "bg-red-100 text-red-700" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-500" },
};

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function OrderDetailPage() {
  const [, params] = useRoute("/orders/:id");
  const id = parseInt(params?.id || "0");
  const { data: order, isLoading, refetch } = useOrder(id);
  const { data: warehouses } = useWarehouses();
  const { data: accounts } = useFinanceAccounts();
  const { data: productsData } = useProducts({ limit: 100 });
  const { toast } = useToast();
  const updateMut = useUpdateOrder();
  const addItemMut = useAddOrderItem();
  const deleteItemMut = useDeleteOrderItem();
  const realizeMut = useRealizeOrder();
  const addPaymentMut = useAddOrderPayment();

  const [showAddItem, setShowAddItem] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [showRealizeModal, setShowRealizeModal] = useState(false);
  const [selectedItems, setSelectedItems] = useState<number[]>([]);
  const [newItem, setNewItem] = useState({ nameSnapshot: "", articleSnapshot: "", brandSnapshot: "", quantity: "1", retailPrice: "0", costPrice: "0" });
  const [payAmount, setPayAmount] = useState("");
  const [payAccountId, setPayAccountId] = useState("");
  const [realizeWarehouseId, setRealizeWarehouseId] = useState("");

  const products = productsData?.data ?? [];

  if (isLoading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Загрузка...</div>;
  if (!order) return <div className="text-center py-16 text-muted-foreground">Заказ не найден</div>;

  const st = STATUS_LABELS[order.status] ?? { label: order.status, color: "bg-gray-100 text-gray-600" };
  const pendingItems = (order.items || []).filter((i: any) => i.status === "pending");
  const debt = Math.max(0, Number(order.totalRevenue || 0) - Number(order.totalPaid || 0));

  async function handleChangeStatus(status: string) {
    try {
      await updateMut.mutateAsync({ id, data: { status } });
      refetch();
      toast({ title: "Статус обновлён" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleAddItem() {
    try {
      await addItemMut.mutateAsync({ orderId: id, data: newItem });
      refetch();
      setShowAddItem(false);
      setNewItem({ nameSnapshot: "", articleSnapshot: "", brandSnapshot: "", quantity: "1", retailPrice: "0", costPrice: "0" });
      toast({ title: "Позиция добавлена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleDeleteItem(itemId: number) {
    if (!confirm("Удалить позицию?")) return;
    try {
      await deleteItemMut.mutateAsync({ orderId: id, itemId });
      refetch();
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleRealize() {
    try {
      await realizeMut.mutateAsync({ orderId: id, data: { itemIds: selectedItems.length > 0 ? selectedItems : undefined, warehouseId: parseInt(realizeWarehouseId) || undefined } });
      refetch();
      setShowRealizeModal(false);
      setSelectedItems([]);
      toast({ title: "Реализация проведена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handlePayment() {
    try {
      await addPaymentMut.mutateAsync({
        orderId: id,
        data: {
          type: "income",
          totalAmount: payAmount,
          items: payAccountId ? [{ accountId: parseInt(payAccountId), amount: payAmount }] : [],
        }
      });
      refetch();
      setShowPayModal(false);
      setPayAmount("");
      toast({ title: "Оплата добавлена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/orders" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold font-mono">{order.number}</h1>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${st.color}`}>{st.label}</span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {format(new Date(order.createdAt), "dd MMMM yyyy, HH:mm", { locale: ru })}
            {order.managerName && ` · ${order.managerName}`}
          </p>
        </div>
        {/* Status change */}
        <div className="flex gap-2 flex-wrap">
          {pendingItems.length > 0 && (
            <button onClick={() => setShowRealizeModal(true)}
              className="flex items-center gap-1.5 bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-green-700 font-medium">
              <Send size={14} /> Реализовать
            </button>
          )}
          <button onClick={() => setShowPayModal(true)}
            className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-sm hover:bg-primary/90 font-medium">
            <CreditCard size={14} /> Оплата
          </button>
          <div className="relative group">
            <button className="flex items-center gap-1.5 border border-border px-3 py-1.5 rounded-lg text-sm hover:bg-muted font-medium">
              Статус <ChevronDown size={14} />
            </button>
            <div className="absolute right-0 top-full mt-1 w-48 bg-background border border-border rounded-lg shadow-lg hidden group-hover:block z-10">
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <button key={k} onClick={() => handleChangeStatus(k)}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors first:rounded-t-lg last:rounded-b-lg">
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: items */}
        <div className="lg:col-span-2 space-y-5">
          {/* Items */}
          <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-muted/30">
              <h2 className="font-semibold">Позиции заказа</h2>
              <button onClick={() => setShowAddItem(!showAddItem)}
                className="flex items-center gap-1.5 text-sm text-primary hover:underline">
                <Plus size={14} /> Добавить
              </button>
            </div>

            {showAddItem && (
              <div className="p-4 border-b border-border bg-blue-50/50 dark:bg-blue-950/20">
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <input className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background" placeholder="Название товара"
                    value={newItem.nameSnapshot} onChange={e => setNewItem(p => ({ ...p, nameSnapshot: e.target.value }))} />
                  <input className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background font-mono" placeholder="Артикул"
                    value={newItem.articleSnapshot} onChange={e => setNewItem(p => ({ ...p, articleSnapshot: e.target.value }))} />
                  <input className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background" placeholder="Бренд"
                    value={newItem.brandSnapshot} onChange={e => setNewItem(p => ({ ...p, brandSnapshot: e.target.value }))} />
                  <div className="grid grid-cols-3 gap-1">
                    <input type="number" className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background" placeholder="Кол-во"
                      value={newItem.quantity} onChange={e => setNewItem(p => ({ ...p, quantity: e.target.value }))} />
                    <input type="number" className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background" placeholder="Цена"
                      value={newItem.retailPrice} onChange={e => setNewItem(p => ({ ...p, retailPrice: e.target.value }))} />
                    <input type="number" className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background" placeholder="Себест."
                      value={newItem.costPrice} onChange={e => setNewItem(p => ({ ...p, costPrice: e.target.value }))} />
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setShowAddItem(false)} className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
                  <button onClick={handleAddItem} disabled={addItemMut.isPending}
                    className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50">
                    Добавить
                  </button>
                </div>
              </div>
            )}

            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Товар</th>
                  <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-16">Кол.</th>
                  <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-24">Цена</th>
                  <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-24">Сумма</th>
                  <th className="text-center px-3 py-3 font-semibold text-muted-foreground w-20">Статус</th>
                  <th className="w-8 px-2 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).length === 0 && (
                  <tr><td colSpan={6} className="text-center py-8 text-muted-foreground text-sm">Нет позиций</td></tr>
                )}
                {(order.items || []).map((item: any) => {
                  const ist = ITEM_STATUS[item.status] ?? { label: item.status, color: "bg-gray-100 text-gray-600" };
                  return (
                    <tr key={item.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{item.nameSnapshot}</div>
                        {item.articleSnapshot && <div className="text-xs text-muted-foreground font-mono">{item.articleSnapshot} {item.brandSnapshot && `· ${item.brandSnapshot}`}</div>}
                      </td>
                      <td className="px-3 py-3 text-right">{item.quantity}</td>
                      <td className="px-3 py-3 text-right font-mono">{fmt(item.retailPrice)}</td>
                      <td className="px-3 py-3 text-right font-mono font-medium">{fmt(Number(item.quantity) * Number(item.retailPrice))}</td>
                      <td className="px-3 py-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ist.color}`}>{ist.label}</span>
                      </td>
                      <td className="px-2 py-3">
                        {item.status === "pending" && (
                          <button onClick={() => handleDeleteItem(item.id)} className="text-muted-foreground hover:text-destructive">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Payments */}
          {(order.payments || []).length > 0 && (
            <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
              <div className="px-5 py-3.5 border-b border-border bg-muted/30">
                <h2 className="font-semibold">Платежи</h2>
              </div>
              <table className="w-full text-sm">
                <tbody>
                  {order.payments.map((p: any) => (
                    <tr key={p.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 text-muted-foreground">
                        {format(new Date(p.createdAt), "dd.MM.yyyy HH:mm")}
                      </td>
                      <td className="px-4 py-3">{p.comment || "Оплата"}</td>
                      <td className={`px-4 py-3 text-right font-mono font-bold ${p.type === "income" ? "text-green-600" : "text-destructive"}`}>
                        {p.type === "income" ? "+" : "−"}{fmt(p.totalAmount)} ₽
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: summary */}
        <div className="space-y-4">
          {/* Client */}
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <h3 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wider">Клиент</h3>
            {order.clientName ? (
              <div>
                <div className="font-medium">{order.clientName}</div>
                {order.clientType && <div className="text-xs text-muted-foreground mt-0.5 capitalize">{order.clientType === "retail" ? "Розница" : "Опт"}</div>}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm italic">Без клиента</p>
            )}
            {order.comment && (
              <div className="mt-3 pt-3 border-t border-border text-sm text-muted-foreground">{order.comment}</div>
            )}
          </div>

          {/* Financials */}
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <h3 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wider">Финансы</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Сумма заказа</span>
                <span className="font-mono font-medium">{fmt(order.totalRevenue)} ₽</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Себестоимость</span>
                <span className="font-mono">{fmt(order.totalCost)} ₽</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 mt-2">
                <span className="text-muted-foreground">Оплачено</span>
                <span className="font-mono font-medium text-green-600">{fmt(order.totalPaid || 0)} ₽</span>
              </div>
              {debt > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Долг</span>
                  <span className="font-mono font-bold text-destructive">{fmt(debt)} ₽</span>
                </div>
              )}
              {order.profit && (
                <div className="flex justify-between border-t border-border pt-2 mt-2">
                  <span className="text-muted-foreground">Прибыль</span>
                  <span className={`font-mono font-bold ${order.profit.grossMargin >= 0 ? "text-green-600" : "text-destructive"}`}>
                    {fmt(order.profit.grossMargin)} ₽
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Realizations */}
          {(order.realizations || []).length > 0 && (
            <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
              <h3 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wider">Реализации</h3>
              <div className="space-y-2 text-sm">
                {order.realizations.map((r: any) => (
                  <div key={r.id} className="flex justify-between items-center">
                    <span className="font-mono text-primary">{r.number}</span>
                    <span className="font-mono">{fmt(r.totalRevenue)} ₽</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Realize Modal */}
      {showRealizeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowRealizeModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold mb-4">Реализация</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Склад</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={realizeWarehouseId} onChange={e => setRealizeWarehouseId(e.target.value)}>
                  <option value="">Без склада</option>
                  {(warehouses || []).map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Позиции для реализации</label>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {pendingItems.map((item: any) => (
                    <label key={item.id} className="flex items-center gap-2 p-2 hover:bg-muted rounded-lg cursor-pointer text-sm">
                      <input type="checkbox" checked={selectedItems.includes(item.id)}
                        onChange={e => setSelectedItems(prev => e.target.checked ? [...prev, item.id] : prev.filter(i => i !== item.id))} />
                      <span>{item.nameSnapshot}</span>
                      <span className="ml-auto font-mono text-xs text-muted-foreground">{item.quantity} шт.</span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Пусто = реализовать все</p>
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setShowRealizeModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleRealize} disabled={realizeMut.isPending}
                className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 font-medium">
                {realizeMut.isPending ? "Проведение..." : "Провести реализацию"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowPayModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h2 className="text-lg font-bold mb-4">Добавить оплату</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Сумма, ₽</label>
                <input type="number" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder="0.00" autoFocus />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Счёт</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={payAccountId} onChange={e => setPayAccountId(e.target.value)}>
                  <option value="">Не указан</option>
                  {(accounts || []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setShowPayModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handlePayment} disabled={!payAmount || addPaymentMut.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                {addPaymentMut.isPending ? "Сохранение..." : "Принять оплату"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
