import { 
  TrendingUp, Users, Briefcase, CheckSquare, Package, 
  ArrowUpRight, ArrowDownRight, DollarSign 
} from "lucide-react";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function Dashboard() {
  const { data: stats, isLoading } = useGetDashboardStats();

  if (isLoading) return <div className="animate-pulse flex space-x-4">Загрузка...</div>;
  if (!stats) return null;

  const kpis = [
    { label: "Выручка сегодня", value: `${stats.todayRevenue.toLocaleString('ru-RU')} ₽`, icon: DollarSign, color: "bg-emerald-500", trend: "+12%" },
    { label: "Продажи сегодня", value: stats.todaySales, icon: TrendingUp, color: "bg-blue-500", trend: "+5%" },
    { label: "Активные клиенты", value: stats.activeClients, icon: Users, color: "bg-indigo-500" },
    { label: "Сделки в работе", value: stats.activeDeals, icon: Briefcase, color: "bg-purple-500" },
    { label: "Задачи", value: stats.pendingTasks, icon: CheckSquare, color: "bg-orange-500" },
    { label: "Мало на складе", value: stats.lowStockItems, icon: Package, color: "bg-red-500" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Обзор бизнеса</h1>
          <p className="text-muted-foreground mt-1">Сводка основных показателей на {format(new Date(), 'dd MMMM yyyy', { locale: ru })}</p>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi, i) => (
          <div key={i} className="bg-card rounded-2xl p-5 shadow-sm border border-border hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-inner ${kpi.color}`}>
                <kpi.icon size={20} />
              </div>
              {kpi.trend && (
                <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full flex items-center ml-auto">
                  <ArrowUpRight size={12} className="mr-1" />
                  {kpi.trend}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground font-medium">{kpi.label}</p>
            <h3 className="text-2xl font-bold text-foreground mt-1">{kpi.value}</h3>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Month Summary Card */}
        <div className="bg-card rounded-2xl p-6 shadow-sm border border-border lg:col-span-1 flex flex-col justify-center relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-[100px] -z-10 group-hover:bg-primary/10 transition-colors" />
          <h3 className="text-lg font-bold text-foreground mb-2">Выручка за месяц</h3>
          <div className="text-4xl font-display font-bold text-primary mb-4">
            {stats.monthRevenue.toLocaleString('ru-RU')} ₽
          </div>
          <div className={`flex items-center gap-2 text-sm font-medium ${stats.monthRevenueChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            <div className={`p-1 rounded-full ${stats.monthRevenueChange >= 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
              {stats.monthRevenueChange >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
            </div>
            <span>{Math.abs(stats.monthRevenueChange)}% по сравнению с прошлым месяцем</span>
          </div>
        </div>

        {/* Recent Sales */}
        <div className="bg-card rounded-2xl p-6 shadow-sm border border-border lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-foreground">Последние продажи</h3>
            <button className="text-sm text-primary hover:underline font-medium">Все продажи</button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-sm text-muted-foreground">
                  <th className="pb-3 font-medium">Чек №</th>
                  <th className="pb-3 font-medium">Клиент</th>
                  <th className="pb-3 font-medium">Сумма</th>
                  <th className="pb-3 font-medium">Оплата</th>
                  <th className="pb-3 font-medium">Дата</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {stats.recentSales?.map((sale) => (
                  <tr key={sale.id} className="border-b border-border/50 hover:bg-muted/50 transition-colors">
                    <td className="py-3 font-medium text-foreground">{sale.receiptNumber}</td>
                    <td className="py-3 text-muted-foreground">{sale.clientName || 'Розничный покупатель'}</td>
                    <td className="py-3 font-medium">{sale.total.toLocaleString('ru-RU')} ₽</td>
                    <td className="py-3">
                      <span className="px-2.5 py-1 bg-secondary text-secondary-foreground rounded-full text-xs font-medium capitalize">
                        {sale.paymentMethod === 'cash' ? 'Наличные' : sale.paymentMethod === 'card' ? 'Карта' : 'QR'}
                      </span>
                    </td>
                    <td className="py-3 text-muted-foreground">{format(new Date(sale.createdAt), 'dd.MM HH:mm')}</td>
                  </tr>
                ))}
                {(!stats.recentSales || stats.recentSales.length === 0) && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">Нет недавних продаж</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
