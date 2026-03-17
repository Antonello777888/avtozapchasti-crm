import { useState } from "react";
import { Link } from "wouter";
import { useOrders } from "@/lib/api";
import { Plus, Search, ChevronRight, ShoppingCart, Filter } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import NewOrderModal from "./NewOrderModal";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: "Новый", color: "bg-blue-100 text-blue-700" },
  in_work: { label: "В работе", color: "bg-yellow-100 text-yellow-700" },
  issued: { label: "Выдано", color: "bg-green-100 text-green-700" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-600" },
  return: { label: "Возврат", color: "bg-red-100 text-red-700" },
  issued_to_realize: { label: "Выдано на реал.", color: "bg-orange-100 text-orange-700" },
  invoiced: { label: "Выставлен счёт", color: "bg-purple-100 text-purple-700" },
  debt: { label: "Долг", color: "bg-red-100 text-red-900" },
  realized_not_issued: { label: "Реализован, не выдан", color: "bg-teal-100 text-teal-700" },
};

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function OrdersPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page] = useState(1);
  const [isNewOpen, setIsNewOpen] = useState(false);

  const { data, isLoading } = useOrders({ search: search || undefined, status: status || undefined, page });

  const orders = data?.data ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Заказы покупателей</h1>
          <p className="text-sm text-muted-foreground mt-1">Всего: {total} заказов</p>
        </div>
        <button
          onClick={() => setIsNewOpen(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium transition-colors"
        >
          <Plus size={16} />
          Новый заказ
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-60">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Поиск по номеру или клиенту..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          value={status}
          onChange={e => setStatus(e.target.value)}
        >
          <option value="">Все статусы</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Номер</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Дата</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Клиент</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Менеджер</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Статус</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Выручка</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Оплачено</th>
              <th className="px-2 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>
            )}
            {!isLoading && orders.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center py-16">
                  <div className="flex flex-col items-center gap-3 text-muted-foreground">
                    <ShoppingCart size={40} className="opacity-20" />
                    <p className="font-medium">Заказов нет</p>
                    <p className="text-xs">Создайте первый заказ</p>
                  </div>
                </td>
              </tr>
            )}
            {orders.map((order: any) => {
              const st = STATUS_LABELS[order.status] ?? { label: order.status, color: "bg-gray-100 text-gray-600" };
              const debt = Math.max(0, Number(order.totalRevenue || 0) - Number(order.totalPaid || 0));
              return (
                <tr key={order.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <Link href={`/orders/${order.id}`} className="font-mono text-primary hover:underline font-medium">
                      {order.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {format(new Date(order.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
                  </td>
                  <td className="px-4 py-3">{order.clientName || <span className="text-muted-foreground italic">Без клиента</span>}</td>
                  <td className="px-4 py-3 text-muted-foreground">{order.managerName || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${st.color}`}>
                      {st.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{fmt(order.totalRevenue)}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`font-mono ${debt > 0 ? "text-destructive" : "text-green-600"}`}>
                      {fmt(order.totalPaid || 0)}
                    </span>
                    {debt > 0 && <div className="text-xs text-destructive">долг: {fmt(debt)}</div>}
                  </td>
                  <td className="px-2 py-3">
                    <Link href={`/orders/${order.id}`}>
                      <ChevronRight size={16} className="text-muted-foreground" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <NewOrderModal open={isNewOpen} onClose={() => setIsNewOpen(false)} />
    </div>
  );
}
