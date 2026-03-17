import { useDashboard } from "@/lib/api";
import { ShoppingCart, Users, Package, TrendingUp, ArrowUpRight, Clock, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: "Новый", color: "bg-blue-100 text-blue-700" },
  in_progress: { label: "В работе", color: "bg-yellow-100 text-yellow-700" },
  waiting_supply: { label: "Ждёт поставки", color: "bg-orange-100 text-orange-700" },
  ready: { label: "Готов", color: "bg-purple-100 text-purple-700" },
  issued: { label: "Выдан", color: "bg-green-100 text-green-700" },
  return: { label: "Возврат", color: "bg-red-100 text-red-700" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-500" },
};

export default function Dashboard() {
  const { data, isLoading } = useDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-muted rounded-xl" />)}
        </div>
      </div>
    );
  }

  const stats = data || { orders: {}, payments: {}, clients: 0, products: 0, recentOrders: [] };

  const cards = [
    {
      title: "Заказов", value: String(stats.orders?.total || 0), unit: "шт",
      sub: `Выручка: ${fmt(stats.orders?.revenue)} ₽`,
      icon: ShoppingCart, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/30",
      href: "/orders",
    },
    {
      title: "Прибыль", value: fmt(stats.orders?.profit), unit: "₽",
      sub: `Себестоимость: ${fmt(stats.orders?.cost)} ₽`,
      icon: TrendingUp, color: "text-green-600", bg: "bg-green-50 dark:bg-green-950/30",
      href: "/reports",
    },
    {
      title: "Клиентов", value: String(stats.clients || 0), unit: "чел",
      sub: "В базе",
      icon: Users, color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-950/30",
      href: "/clients",
    },
    {
      title: "Поступления", value: fmt(stats.payments?.income), unit: "₽",
      sub: `Расходы: ${fmt(stats.payments?.expense)} ₽`,
      icon: ArrowUpRight, color: "text-orange-600", bg: "bg-orange-50 dark:bg-orange-950/30",
      href: "/finance",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Дашборд</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {format(new Date(), "d MMMM yyyy", { locale: ru })} · Магазин автозапчастей
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <Link key={card.title} href={card.href}>
            <div className="border border-border rounded-xl p-5 bg-card shadow-sm hover:shadow-md transition-all cursor-pointer group">
              <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 rounded-xl ${card.bg} flex items-center justify-center`}>
                  <card.icon size={20} className={card.color} />
                </div>
                <ChevronRight size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" />
              </div>
              <div className="text-2xl font-bold font-mono">
                {card.value}
                <span className="text-sm font-normal text-muted-foreground ml-1">{card.unit}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">{card.title}</div>
              <div className="text-xs text-muted-foreground/70 mt-0.5">{card.sub}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Recent orders */}
      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="font-semibold flex items-center gap-2"><Clock size={16} className="text-muted-foreground" />Последние заказы</h2>
          <Link href="/orders" className="text-sm text-primary hover:underline">Все заказы →</Link>
        </div>
        {(!stats.recentOrders || stats.recentOrders.length === 0) ? (
          <div className="text-center py-12 text-muted-foreground text-sm">Заказов пока нет</div>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {stats.recentOrders.map((order: any) => {
                const st = STATUS_LABELS[order.status] ?? { label: order.status, color: "bg-gray-100 text-gray-600" };
                return (
                  <tr key={order.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3">
                      <Link href={`/orders/${order.id}`} className="font-mono text-primary hover:underline font-medium">{order.number}</Link>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {format(new Date(order.createdAt), "dd.MM HH:mm", { locale: ru })}
                    </td>
                    <td className="px-3 py-3">{order.clientName || <span className="italic text-muted-foreground">Без клиента</span>}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${st.color}`}>{st.label}</span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-medium">
                      {Number(order.totalRevenue || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2 })} ₽
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
