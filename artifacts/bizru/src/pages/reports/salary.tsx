import { useState } from "react";
import { useSalaryReport } from "@/lib/api";
import { TrendingUp, User } from "lucide-react";

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function SalaryReportPage() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const { data: report, isLoading } = useSalaryReport({ dateFrom: dateFrom || undefined, dateTo: dateTo || undefined });

  const managers = report ?? [];
  const totalSalary = managers.reduce((s: number, m: any) => s + Number(m.salary), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Расчёт зарплаты</h1>
          <p className="text-sm text-muted-foreground mt-1">Зарплата рассчитывается как % от прибыли по закрытым заказам</p>
        </div>
        <div className="flex gap-2 items-center text-sm">
          <label className="text-muted-foreground">С:</label>
          <input type="date" className="border border-border rounded-lg px-3 py-2 text-sm bg-background" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <label className="text-muted-foreground">По:</label>
          <input type="date" className="border border-border rounded-lg px-3 py-2 text-sm bg-background" value={dateTo} onChange={e => setDateTo(e.target.value)} />
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Загрузка...</div>
      ) : managers.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <User size={40} className="mx-auto opacity-20 mb-3" />
          <p>Менеджеров нет</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
              <div className="text-sm text-muted-foreground mb-1">Всего менеджеров</div>
              <div className="text-2xl font-bold">{managers.length}</div>
            </div>
            <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
              <div className="text-sm text-muted-foreground mb-1">Итого к выплате</div>
              <div className="text-2xl font-bold font-mono text-green-600">{fmt(totalSalary)} ₽</div>
            </div>
            <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
              <div className="text-sm text-muted-foreground mb-1">Средняя зарплата</div>
              <div className="text-2xl font-bold font-mono">{fmt(managers.length > 0 ? totalSalary / managers.length : 0)} ₽</div>
            </div>
          </div>

          <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Менеджер</th>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Email</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Заказов</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Выручка</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Прибыль</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground">% зарп.</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground">К выплате</th>
                </tr>
              </thead>
              <tbody>
                {managers.map((m: any) => (
                  <tr key={m.manager.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium">{m.manager.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{m.manager.email}</td>
                    <td className="px-4 py-3 text-right">{m.orders}</td>
                    <td className="px-4 py-3 text-right font-mono">{fmt(m.revenue)} ₽</td>
                    <td className={`px-4 py-3 text-right font-mono ${m.profit >= 0 ? "text-green-600" : "text-destructive"}`}>{fmt(m.profit)} ₽</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{m.manager.salaryPercent}%</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-green-600">{fmt(m.salary)} ₽</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
