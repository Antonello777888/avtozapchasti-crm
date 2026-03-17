import { useGetSalesSummary, useGetTopProducts } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export default function Reports() {
  const { data: summary } = useGetSalesSummary();
  const { data: topProducts } = useGetTopProducts();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Аналитика и отчеты</h1>
        <p className="text-muted-foreground mt-1">Показатели за текущий месяц</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
          <h3 className="text-sm text-muted-foreground font-medium mb-1">Выручка</h3>
          <div className="text-3xl font-bold">{summary?.totalRevenue?.toLocaleString('ru-RU')} ₽</div>
        </div>
        <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
          <h3 className="text-sm text-muted-foreground font-medium mb-1">Кол-во чеков</h3>
          <div className="text-3xl font-bold">{summary?.totalSales}</div>
        </div>
        <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
          <h3 className="text-sm text-muted-foreground font-medium mb-1">Средний чек</h3>
          <div className="text-3xl font-bold">{summary?.averageOrder?.toLocaleString('ru-RU')} ₽</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
          <h3 className="text-lg font-bold mb-6">Динамика выручки</h3>
          <div className="h-72">
            {summary?.chartData && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#64748b'}} />
                  <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#64748b'}} />
                  <Tooltip cursor={{fill: '#f1f5f9'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
          <h3 className="text-lg font-bold mb-6">Топ продаваемых товаров</h3>
          <div className="space-y-4">
            {topProducts?.map((p, i) => (
              <div key={p.productId} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-bold text-muted-foreground">
                    {i + 1}
                  </div>
                  <div>
                    <div className="font-medium text-sm">{p.productName}</div>
                    <div className="text-xs text-muted-foreground">{p.quantity} шт. продано</div>
                  </div>
                </div>
                <div className="font-bold">{p.revenue.toLocaleString('ru-RU')} ₽</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
