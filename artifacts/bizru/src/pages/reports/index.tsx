import { useState } from "react";
import { usePnL, useTopProducts, useDashboard } from "@/lib/api";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { TrendingUp, TrendingDown, Package, DollarSign } from "lucide-react";

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmt2 = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Reports() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const params = { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined };
  const { data: pnl, isLoading: pnlLoading } = usePnL(params);
  const { data: topProducts } = useTopProducts({ ...params, limit: 10 });
  const { data: dashboard } = useDashboard(params);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <h1 className="text-2xl font-bold">Отчёты и аналитика</h1>
        <div className="flex gap-2 items-center text-sm">
          <label className="text-muted-foreground">С:</label>
          <input type="date" className="border border-border rounded-lg px-3 py-2 text-sm bg-background" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <label className="text-muted-foreground">По:</label>
          <input type="date" className="border border-border rounded-lg px-3 py-2 text-sm bg-background" value={dateTo} onChange={e => setDateTo(e.target.value)} />
        </div>
      </div>

      {/* P&L Summary */}
      {pnl && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2"><DollarSign size={16} />Выручка</div>
            <div className="text-2xl font-bold font-mono">{fmt(pnl.revenue)} ₽</div>
            <div className="text-xs text-muted-foreground mt-1">{pnl.orders} заказов</div>
          </div>
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2"><Package size={16} />Себестоимость</div>
            <div className="text-2xl font-bold font-mono">{fmt(pnl.cost)} ₽</div>
            <div className="text-xs text-muted-foreground mt-1">Маржа: {pnl.margin}%</div>
          </div>
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              {pnl.gross >= 0 ? <TrendingUp size={16} className="text-green-600" /> : <TrendingDown size={16} className="text-destructive" />}
              Валовая прибыль
            </div>
            <div className={`text-2xl font-bold font-mono ${pnl.gross >= 0 ? "text-green-600" : "text-destructive"}`}>{fmt(pnl.gross)} ₽</div>
            <div className="text-xs text-muted-foreground mt-1">{pnl.margin}% маржа</div>
          </div>
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              {pnl.net >= 0 ? <TrendingUp size={16} className="text-green-600" /> : <TrendingDown size={16} className="text-destructive" />}
              Чистая прибыль
            </div>
            <div className={`text-2xl font-bold font-mono ${pnl.net >= 0 ? "text-green-600" : "text-destructive"}`}>{fmt(pnl.net)} ₽</div>
            <div className="text-xs text-muted-foreground mt-1">Поступ.: {fmt(pnl.income)} | Расх.: {fmt(pnl.expense)} ₽</div>
          </div>
        </div>
      )}

      {/* Top products */}
      {topProducts && topProducts.length > 0 && (
        <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
          <h2 className="font-semibold mb-4">Топ-10 товаров по выручке</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProducts} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-30} textAnchor="end" height={55} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${(v / 1000).toFixed(0)}к`} />
                <Tooltip formatter={(v: any) => [`${fmt2(v)} ₽`, ""]} />
                <Bar dataKey="revenue" name="Выручка" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="Прибыль" fill="hsl(142 71% 45%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 border border-border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold text-muted-foreground">#</th>
                  <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Товар</th>
                  <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Кол-во</th>
                  <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Выручка</th>
                  <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Прибыль</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p: any, i: number) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{p.name}</div>
                      {p.article && <div className="text-xs text-muted-foreground font-mono">{p.article} {p.brand && `· ${p.brand}`}</div>}
                    </td>
                    <td className="px-3 py-2 text-right">{Number(p.qty).toFixed(0)} шт</td>
                    <td className="px-3 py-2 text-right font-mono">{fmt2(p.revenue)} ₽</td>
                    <td className={`px-3 py-2 text-right font-mono font-bold ${Number(p.profit) >= 0 ? "text-green-600" : "text-destructive"}`}>{fmt2(p.profit)} ₽</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payments breakdown */}
      {pnl && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <h2 className="font-semibold mb-3">Финансовый итог</h2>
            <div className="space-y-2 text-sm">
              {[
                { label: "Поступления", value: pnl.income, color: "text-green-600" },
                { label: "Расходы", value: pnl.expense, color: "text-destructive" },
                { label: "Чистый денежный поток", value: pnl.net, color: pnl.net >= 0 ? "text-green-600" : "text-destructive" },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-center py-1 border-b border-border last:border-0">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className={`font-mono font-bold ${row.color}`}>{fmt2(row.value)} ₽</span>
                </div>
              ))}
            </div>
          </div>
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <h2 className="font-semibold mb-3">Прибыльность</h2>
            <div className="space-y-2 text-sm">
              {[
                { label: "Выручка", value: pnl.revenue },
                { label: "Себестоимость", value: pnl.cost },
                { label: "Валовая прибыль", value: pnl.gross },
                { label: "Маржа", value: null, text: `${pnl.margin}%` },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-center py-1 border-b border-border last:border-0">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className={`font-mono font-bold ${row.value !== null && Number(row.value) < 0 ? "text-destructive" : ""}`}>
                    {row.text || `${fmt2(row.value)} ₽`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
