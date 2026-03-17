import { useState } from "react";
import { useFinanceAccounts, useFinanceSummary, useFinancePayments, useCreateFinanceAccount, useTransfer } from "@/lib/api";
import { Link } from "wouter";
import { Plus, Wallet, ArrowUpRight, ArrowDownRight, ArrowLeftRight, TrendingUp, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

const ACCOUNT_TYPE_LABEL: Record<string, string> = { cash: "Касса", terminal: "Терминал", bank: "Банк", other: "Прочее" };
const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function FinancePage() {
  const { data: accounts, refetch: refetchAccounts } = useFinanceAccounts();
  const { data: summary } = useFinanceSummary();
  const { data: paymentsData } = useFinancePayments({ limit: 30 });
  const createAccountMut = useCreateFinanceAccount();
  const transferMut = useTransfer();
  const { toast } = useToast();

  const [modal, setModal] = useState<"none" | "account" | "transfer">("none");
  const [accountForm, setAccountForm] = useState({ name: "", type: "cash" });
  const [transferForm, setTransferForm] = useState({ fromAccountId: "", toAccountId: "", amount: "", comment: "" });

  const payments = paymentsData?.data ?? [];
  const accountList = accounts ?? [];
  const totalBalance = accountList.reduce((s: number, a: any) => s + Number(a.balance), 0);

  async function handleCreateAccount() {
    try {
      await createAccountMut.mutateAsync({ name: accountForm.name, type: accountForm.type, balance: 0 });
      refetchAccounts();
      setModal("none");
      toast({ title: "Счёт создан" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleTransfer() {
    try {
      await transferMut.mutateAsync(transferForm);
      refetchAccounts();
      setModal("none");
      toast({ title: "Перевод выполнен" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Финансы</h1>
        <div className="flex gap-2">
          <button onClick={() => setModal("transfer")} className="flex items-center gap-2 border border-border px-3 py-2 rounded-lg hover:bg-muted text-sm font-medium">
            <ArrowLeftRight size={14} /> Перевод
          </button>
          <button onClick={() => setModal("account")} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
            <Plus size={16} /> Новый счёт
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-border rounded-xl p-5 bg-card shadow-sm col-span-2 lg:col-span-1">
          <div className="text-sm text-muted-foreground mb-1">Итого баланс</div>
          <div className="text-2xl font-bold font-mono">{fmt(totalBalance)} ₽</div>
        </div>
        {summary && (
          <>
            <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
              <div className="text-sm text-muted-foreground mb-1 flex items-center gap-1"><ArrowUpRight size={14} className="text-green-600" />Доходы</div>
              <div className="text-xl font-bold font-mono text-green-600">{fmt(summary.income)} ₽</div>
            </div>
            <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
              <div className="text-sm text-muted-foreground mb-1 flex items-center gap-1"><ArrowDownRight size={14} className="text-destructive" />Расходы</div>
              <div className="text-xl font-bold font-mono text-destructive">{fmt(summary.expense)} ₽</div>
            </div>
            <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
              <div className="text-sm text-muted-foreground mb-1 flex items-center gap-1"><TrendingUp size={14} className="text-primary" />Прибыль</div>
              <div className={`text-xl font-bold font-mono ${summary.profit >= 0 ? "text-green-600" : "text-destructive"}`}>{fmt(summary.profit)} ₽</div>
            </div>
          </>
        )}
      </div>

      {/* Accounts */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Счета</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {accountList.map((a: any) => (
            <div key={a.id} className="border border-border rounded-xl p-5 bg-card shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><Wallet size={18} className="text-primary" /></div>
                <div>
                  <div className="font-semibold">{a.name}</div>
                  <div className="text-xs text-muted-foreground">{ACCOUNT_TYPE_LABEL[a.type] || a.type}</div>
                </div>
              </div>
              <div className="text-2xl font-bold font-mono">{fmt(a.balance)} ₽</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent payments */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Последние транзакции</h2>
        <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
          {payments.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">Транзакций нет</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Дата</th>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Тип</th>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Документ / Комментарий</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Сумма</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p: any) => (
                  <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-3 text-muted-foreground">{format(new Date(p.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${p.type === "income" ? "bg-green-100 text-green-700" : p.type === "expense" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"}`}>
                        {p.type === "income" ? <><ArrowUpRight size={10} />Доход</> : p.type === "expense" ? <><ArrowDownRight size={10} />Расход</> : <><ArrowLeftRight size={10} />Перевод</>}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-0.5">
                        {p.orderId && (
                          <Link href={`/orders/${p.orderId}`} className="flex items-center gap-1 text-xs text-primary hover:underline font-medium">
                            <ExternalLink size={10} /> Заказ #{p.orderNumber || p.orderId}
                          </Link>
                        )}
                        {p.comment && <span className="text-muted-foreground text-sm">{p.comment}</span>}
                        {!p.orderId && !p.comment && <span className="text-muted-foreground">—</span>}
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-bold ${p.type === "income" ? "text-green-600" : p.type === "expense" ? "text-destructive" : "text-blue-600"}`}>
                      {p.type === "income" ? "+" : p.type === "expense" ? "−" : "↔"}{fmt(p.totalAmount)} ₽
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Account modal */}
      {modal === "account" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h2 className="text-lg font-bold mb-4">Новый счёт</h2>
            <div className="space-y-3">
              <div><label className="block text-sm font-medium mb-1">Название</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={accountForm.name} onChange={e => setAccountForm(p => ({ ...p, name: e.target.value }))} placeholder="Касса магазина" />
              </div>
              <div><label className="block text-sm font-medium mb-1">Тип</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={accountForm.type} onChange={e => setAccountForm(p => ({ ...p, type: e.target.value }))}>
                  <option value="cash">Касса</option><option value="terminal">Терминал</option><option value="bank">Банк</option><option value="other">Прочее</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setModal("none")} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleCreateAccount} disabled={!accountForm.name || createAccountMut.isPending} className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">Создать</button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer modal */}
      {modal === "transfer" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h2 className="text-lg font-bold mb-4">Перевод между счетами</h2>
            <div className="space-y-3">
              <div><label className="block text-sm font-medium mb-1">Откуда</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={transferForm.fromAccountId} onChange={e => setTransferForm(p => ({ ...p, fromAccountId: e.target.value }))}>
                  <option value="">Выберите счёт</option>
                  {accountList.map((a: any) => <option key={a.id} value={a.id}>{a.name} ({fmt(a.balance)} ₽)</option>)}
                </select>
              </div>
              <div><label className="block text-sm font-medium mb-1">Куда</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={transferForm.toAccountId} onChange={e => setTransferForm(p => ({ ...p, toAccountId: e.target.value }))}>
                  <option value="">Выберите счёт</option>
                  {accountList.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div><label className="block text-sm font-medium mb-1">Сумма, ₽</label>
                <input type="number" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={transferForm.amount} onChange={e => setTransferForm(p => ({ ...p, amount: e.target.value }))} placeholder="0.00" />
              </div>
              <div><label className="block text-sm font-medium mb-1">Комментарий</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={transferForm.comment} onChange={e => setTransferForm(p => ({ ...p, comment: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setModal("none")} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleTransfer} disabled={!transferForm.fromAccountId || !transferForm.toAccountId || !transferForm.amount || transferMut.isPending} className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">Перевести</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
