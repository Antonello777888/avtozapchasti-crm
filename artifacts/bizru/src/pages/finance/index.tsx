import { useState } from "react";
import {
  useFinanceAccounts, useFinanceSummary, useFinancePayments,
  useCreateFinanceAccount, useTransfer, useCreatePayment,
  useAccountTransactions, useDeleteFinanceAccount, useDeleteFinancePayment, useMe,
} from "@/lib/api";
import { Link } from "wouter";
import {
  Plus, Wallet, ArrowUpRight, ArrowDownRight, ArrowLeftRight,
  TrendingUp, ExternalLink, ChevronRight, X, PlusCircle, MinusCircle,
  History, User, Clock, Trash2, Send,
} from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";

const ACCOUNT_TYPE_LABEL: Record<string, string> = {
  cash: "Касса", terminal: "Терминал", bank: "Банк", other: "Прочее",
};
const ACCOUNT_TYPE_COLOR: Record<string, string> = {
  cash: "bg-green-100 text-green-700",
  terminal: "bg-blue-100 text-blue-700",
  bank: "bg-purple-100 text-purple-700",
  other: "bg-gray-100 text-gray-600",
};
const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ── Account detail side panel ─────────────────────────────────
function AccountPanel({ account, onClose, onOperationDone }: {
  account: any;
  onClose: () => void;
  onOperationDone: () => void;
}) {
  const { data: txData, isLoading, refetch } = useAccountTransactions(account.id);
  const createPaymentMut = useCreatePayment();
  const { toast } = useToast();

  const [opModal, setOpModal] = useState<"income" | "expense" | null>(null);
  const [opForm, setOpForm] = useState({ amount: "", reason: "" });

  const transactions = txData?.data ?? [];

  async function handleOperation() {
    if (!opForm.amount || Number(opForm.amount) <= 0) {
      toast({ title: "Укажите сумму", variant: "destructive" }); return;
    }
    if (!opForm.reason.trim()) {
      toast({ title: "Причина обязательна", variant: "destructive" }); return;
    }
    try {
      await createPaymentMut.mutateAsync({
        type: opModal,
        totalAmount: opForm.amount,
        comment: opForm.reason,
        accountId: account.id,
      });
      refetch();
      onOperationDone();
      setOpModal(null);
      setOpForm({ amount: "", reason: "" });
      toast({ title: opModal === "income" ? "Пополнение выполнено" : "Списание выполнено" });
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-background w-full max-w-2xl h-full flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Wallet size={18} className="text-primary" />
            </div>
            <div>
              <div className="font-bold text-lg">{account.name}</div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ACCOUNT_TYPE_COLOR[account.type] || "bg-gray-100 text-gray-600"}`}>
                {ACCOUNT_TYPE_LABEL[account.type] || account.type}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded">
            <X size={20} />
          </button>
        </div>

        {/* Balance & actions */}
        <div className="px-6 py-5 border-b border-border bg-muted/20">
          <div className="text-sm text-muted-foreground mb-1">Текущий баланс</div>
          <div className="text-3xl font-bold font-mono mb-4">{fmt(account.balance)} ₽</div>
          <div className="flex gap-3">
            <button
              onClick={() => { setOpModal("income"); setOpForm({ amount: "", reason: "" }); }}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 text-sm font-medium">
              <PlusCircle size={15} /> Пополнить
            </button>
            <button
              onClick={() => { setOpModal("expense"); setOpForm({ amount: "", reason: "" }); }}
              className="flex items-center gap-2 bg-destructive text-destructive-foreground px-4 py-2 rounded-lg hover:bg-destructive/90 text-sm font-medium">
              <MinusCircle size={15} /> Списать
            </button>
          </div>
        </div>

        {/* Transaction history */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-6 py-4 flex items-center gap-2 border-b border-border">
            <History size={16} className="text-muted-foreground" />
            <h3 className="font-semibold text-sm">История операций</h3>
            <span className="text-xs text-muted-foreground">({txData?.total ?? 0} записей)</span>
          </div>

          {isLoading && (
            <div className="text-center py-12 text-muted-foreground text-sm">Загрузка...</div>
          )}
          {!isLoading && transactions.length === 0 && (
            <div className="text-center py-16 text-muted-foreground text-sm">Операций нет</div>
          )}
          {!isLoading && transactions.map((t: any) => {
            const isIncome = t.type === "income";
            const isExpense = t.type === "expense";
            const isTransfer = t.type === "transfer";
            return (
              <div key={t.id} className="px-6 py-4 border-b border-border last:border-0 hover:bg-muted/20">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      isIncome ? "bg-green-100 text-green-600" :
                      isExpense ? "bg-red-100 text-red-600" :
                      "bg-blue-100 text-blue-600"
                    }`}>
                      {isIncome ? <ArrowUpRight size={14} /> : isExpense ? <ArrowDownRight size={14} /> : <ArrowLeftRight size={14} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          isIncome ? "bg-green-100 text-green-700" :
                          isExpense ? "bg-red-100 text-red-700" :
                          "bg-blue-100 text-blue-700"
                        }`}>
                          {isIncome ? "Пополнение" : isExpense ? "Списание" : "Перевод"}
                        </span>
                        {t.orderId && (
                          <Link href={`/orders/${t.orderId}`} className="flex items-center gap-1 text-xs text-primary hover:underline">
                            <ExternalLink size={10} /> Заказ #{t.orderNumber || t.orderId}
                          </Link>
                        )}
                      </div>
                      {t.comment && (
                        <div className="text-sm mt-1 text-foreground font-medium">{t.comment}</div>
                      )}
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock size={10} />
                          {format(new Date(t.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
                        </span>
                        {t.createdByName && (
                          <span className="flex items-center gap-1">
                            <User size={10} />
                            {t.createdByName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className={`text-right font-mono font-bold text-base flex-shrink-0 ${
                    isIncome ? "text-green-600" :
                    isExpense ? "text-destructive" :
                    "text-blue-600"
                  }`}>
                    {isIncome ? "+" : isExpense ? "−" : "↔"}{fmt(t.totalAmount)} ₽
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Operation modal */}
      {opModal && (
        <div className="absolute inset-0 z-10 flex items-center justify-center" onClick={e => e.target === e.currentTarget && setOpModal(null)}>
          <div className="absolute inset-0 bg-black/20" onClick={() => setOpModal(null)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm mx-4 p-6 z-20">
            <div className="flex items-center gap-2 mb-4">
              {opModal === "income"
                ? <PlusCircle size={18} className="text-green-600" />
                : <MinusCircle size={18} className="text-destructive" />}
              <h3 className="font-bold text-lg">
                {opModal === "income" ? "Пополнение счёта" : "Списание со счёта"}
              </h3>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Счёт</label>
                <div className="text-sm text-muted-foreground bg-muted/50 rounded-lg px-3 py-2 border border-border">
                  {account.name} — {fmt(account.balance)} ₽
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Сумма, ₽ <span className="text-destructive">*</span>
                </label>
                <input
                  type="number" min="0.01" step="0.01"
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={opForm.amount}
                  onChange={e => setOpForm(p => ({ ...p, amount: e.target.value }))}
                  placeholder="0.00"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Причина <span className="text-destructive">*</span>
                </label>
                <textarea
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none"
                  rows={3}
                  value={opForm.reason}
                  onChange={e => setOpForm(p => ({ ...p, reason: e.target.value }))}
                  placeholder={opModal === "income" ? "Например: Инкассация, оплата от клиента..." : "Например: Закупка расходников, аренда..."}
                />
                {!opForm.reason.trim() && opForm.amount && (
                  <p className="text-xs text-destructive mt-1">Укажите причину операции</p>
                )}
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setOpModal(null)}
                className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button
                onClick={handleOperation}
                disabled={createPaymentMut.isPending || !opForm.amount || !opForm.reason.trim()}
                className={`px-4 py-2 text-sm rounded-lg font-medium disabled:opacity-50 text-white ${
                  opModal === "income" ? "bg-green-600 hover:bg-green-700" : "bg-destructive hover:bg-destructive/90"
                }`}>
                {createPaymentMut.isPending ? "Сохранение..." : opModal === "income" ? "Пополнить" : "Списать"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main finance page ─────────────────────────────────────────
export default function FinancePage() {
  const { data: accounts, refetch: refetchAccounts } = useFinanceAccounts();
  const { data: summary } = useFinanceSummary();
  const { data: paymentsData, refetch: refetchPayments } = useFinancePayments({ limit: 30 });
  const createAccountMut = useCreateFinanceAccount();
  const deleteAccountMut = useDeleteFinanceAccount();
  const deletePaymentMut = useDeleteFinancePayment();
  const transferMut = useTransfer();
  const { data: currentUser } = useMe();
  const isAdmin = (currentUser as any)?.role === "admin";
  const { toast } = useToast();

  const [modal, setModal] = useState<"none" | "account" | "transfer">("none");
  const [selectedAccount, setSelectedAccount] = useState<any | null>(null);
  const [accountForm, setAccountForm] = useState({ name: "", type: "cash" });
  const [transferForm, setTransferForm] = useState({ fromAccountId: "", toAccountId: "", amount: "", comment: "" });
  const [deleteAccountTarget, setDeleteAccountTarget] = useState<any | null>(null);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState<any | null>(null);
  const [requestDeleteModal, setRequestDeleteModal] = useState<{ entityType: string; entityId: number; entityDescription: string } | null>(null);

  const payments = paymentsData?.data ?? [];
  const accountList = accounts ?? [];
  const totalBalance = accountList.reduce((s: number, a: any) => s + Number(a.balance), 0);

  async function handleCreateAccount() {
    try {
      await createAccountMut.mutateAsync({ name: accountForm.name, type: accountForm.type, balance: 0 });
      refetchAccounts();
      setModal("none");
      setAccountForm({ name: "", type: "cash" });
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

  // When selected account changes (after operation), refresh accounts list
  function handleOperationDone() {
    refetchAccounts();
    // Update the selected account balance from fresh data
    setTimeout(() => {
      const fresh = (accounts ?? []).find((a: any) => a.id === selectedAccount?.id);
      if (fresh) setSelectedAccount(fresh);
    }, 500);
  }

  async function handleDeleteAccount(account: any) {
    try {
      await deleteAccountMut.mutateAsync(account.id);
      setDeleteAccountTarget(null);
      toast({ title: "Счёт удалён" });
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  async function handleDeletePayment(payment: any) {
    try {
      await deletePaymentMut.mutateAsync(payment.id);
      refetchPayments();
      setDeletePaymentTarget(null);
      toast({ title: "Транзакция удалена", description: "Баланс счёта скорректирован" });
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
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

      {/* Accounts — clickable */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Счета</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {accountList.map((a: any) => (
            <div key={a.id} className="border border-border rounded-xl p-5 bg-card shadow-sm hover:border-primary/50 hover:shadow-md transition-all group relative">
              <button onClick={() => setSelectedAccount(a)} className="w-full text-left">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Wallet size={18} className="text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{a.name}</div>
                    <div className={`text-xs px-1.5 py-0.5 rounded-full inline-block mt-0.5 ${ACCOUNT_TYPE_COLOR[a.type] || "bg-gray-100 text-gray-600"}`}>
                      {ACCOUNT_TYPE_LABEL[a.type] || a.type}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
                </div>
                <div className="text-2xl font-bold font-mono">{fmt(a.balance)} ₽</div>
                <div className="text-xs text-muted-foreground mt-1">Нажмите для просмотра истории</div>
              </button>
              <div className="flex gap-1 mt-3 pt-3 border-t border-border" onClick={e => e.stopPropagation()}>
                {isAdmin ? (
                  <button
                    onClick={() => setDeleteAccountTarget(a)}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 px-2 py-1 rounded-lg transition-colors"
                  >
                    <Trash2 size={12} /> Удалить
                  </button>
                ) : (
                  <button
                    onClick={() => setRequestDeleteModal({ entityType: "account", entityId: a.id, entityDescription: `Счёт: ${a.name}` })}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-amber-600 hover:bg-amber-50 px-2 py-1 rounded-lg transition-colors"
                  >
                    <Send size={12} /> Запросить удаление
                  </button>
                )}
              </div>
            </div>
          ))}
          {accountList.length === 0 && (
            <div className="col-span-3 text-center py-12 text-muted-foreground text-sm border border-dashed border-border rounded-xl">
              Счетов нет. Создайте первый счёт.
            </div>
          )}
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
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Причина / Документ</th>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Кто</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Сумма</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {payments.map((p: any) => (
                  <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/20 group">
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {format(new Date(p.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                        p.type === "income" ? "bg-green-100 text-green-700" :
                        p.type === "expense" ? "bg-red-100 text-red-700" :
                        "bg-blue-100 text-blue-700"
                      }`}>
                        {p.type === "income" ? <><ArrowUpRight size={10} />Пополнение</> :
                         p.type === "expense" ? <><ArrowDownRight size={10} />Списание</> :
                         <><ArrowLeftRight size={10} />Перевод</>}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-0.5">
                        {p.orderId && (
                          <Link href={`/orders/${p.orderId}`} className="flex items-center gap-1 text-xs text-primary hover:underline font-medium">
                            <ExternalLink size={10} /> Заказ #{p.orderNumber || p.orderId}
                          </Link>
                        )}
                        {p.comment && <span className="text-sm text-foreground">{p.comment}</span>}
                        {!p.orderId && !p.comment && <span className="text-muted-foreground">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {p.createdByName || <span className="text-muted-foreground/50">—</span>}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-bold ${
                      p.type === "income" ? "text-green-600" :
                      p.type === "expense" ? "text-destructive" :
                      "text-blue-600"
                    }`}>
                      {p.type === "income" ? "+" : p.type === "expense" ? "−" : "↔"}{fmt(p.totalAmount)} ₽
                    </td>
                    <td className="px-2 py-3">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                        {isAdmin ? (
                          <button
                            onClick={() => setDeletePaymentTarget(p)}
                            className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                            title="Удалить транзакцию"
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : (
                          <button
                            onClick={() => setRequestDeleteModal({ entityType: "payment", entityId: p.id, entityDescription: `Транзакция #${p.id} — ${fmt(p.totalAmount)} ₽` })}
                            className="p-1.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Запросить удаление"
                          >
                            <Send size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Account detail panel */}
      {selectedAccount && (
        <AccountPanel
          account={selectedAccount}
          onClose={() => setSelectedAccount(null)}
          onOperationDone={handleOperationDone}
        />
      )}

      {/* New account modal */}
      {modal === "account" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h2 className="text-lg font-bold mb-4">Новый счёт</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Название</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={accountForm.name}
                  onChange={e => setAccountForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="Касса магазина" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Тип</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={accountForm.type}
                  onChange={e => setAccountForm(p => ({ ...p, type: e.target.value }))}>
                  <option value="cash">Касса</option>
                  <option value="terminal">Терминал</option>
                  <option value="bank">Банк</option>
                  <option value="other">Прочее</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setModal("none")}
                className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleCreateAccount}
                disabled={!accountForm.name || createAccountMut.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                Создать
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete account confirmation */}
      {deleteAccountTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteAccountTarget(null)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6 border border-border">
            <h2 className="text-lg font-bold mb-2">Удалить счёт?</h2>
            <p className="text-sm text-muted-foreground mb-1">Счёт <strong>{deleteAccountTarget.name}</strong> будет деактивирован.</p>
            <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 mb-4 border border-amber-200">Удалить можно только счёт с нулевым балансом.</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeleteAccountTarget(null)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={() => handleDeleteAccount(deleteAccountTarget)} disabled={deleteAccountMut.isPending}
                className="px-4 py-2 text-sm bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 disabled:opacity-50 font-medium">
                {deleteAccountMut.isPending ? "Удаление..." : "Удалить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete payment confirmation */}
      {deletePaymentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeletePaymentTarget(null)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6 border border-border">
            <h2 className="text-lg font-bold mb-2">Удалить транзакцию?</h2>
            <p className="text-sm text-muted-foreground mb-1">Транзакция #{deletePaymentTarget.id} на сумму <strong>{fmt(deletePaymentTarget.totalAmount)} ₽</strong> будет удалена.</p>
            <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-4 border border-red-200">Баланс связанного счёта будет скорректирован автоматически.</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeletePaymentTarget(null)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={() => handleDeletePayment(deletePaymentTarget)} disabled={deletePaymentMut.isPending}
                className="px-4 py-2 text-sm bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 disabled:opacity-50 font-medium">
                {deletePaymentMut.isPending ? "Удаление..." : "Удалить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request delete modal (for managers) */}
      {requestDeleteModal && (
        <RequestDeleteModal
          entityType={requestDeleteModal.entityType}
          entityId={requestDeleteModal.entityId}
          entityDescription={requestDeleteModal.entityDescription}
          onClose={() => setRequestDeleteModal(null)}
        />
      )}

      {/* Transfer modal */}
      {modal === "transfer" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h2 className="text-lg font-bold mb-4">Перевод между счетами</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Откуда</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={transferForm.fromAccountId}
                  onChange={e => setTransferForm(p => ({ ...p, fromAccountId: e.target.value }))}>
                  <option value="">Выберите счёт</option>
                  {accountList.map((a: any) => <option key={a.id} value={a.id}>{a.name} ({fmt(a.balance)} ₽)</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Куда</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={transferForm.toAccountId}
                  onChange={e => setTransferForm(p => ({ ...p, toAccountId: e.target.value }))}>
                  <option value="">Выберите счёт</option>
                  {accountList.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Сумма, ₽</label>
                <input type="number" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={transferForm.amount}
                  onChange={e => setTransferForm(p => ({ ...p, amount: e.target.value }))}
                  placeholder="0.00" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Комментарий</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={transferForm.comment}
                  onChange={e => setTransferForm(p => ({ ...p, comment: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setModal("none")}
                className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleTransfer}
                disabled={!transferForm.fromAccountId || !transferForm.toAccountId || !transferForm.amount || transferMut.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                Перевести
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
