import { useState } from "react";
import { useMovements, useDeleteMovement, useClearMovements, useMe } from "@/lib/api";
import { Link } from "wouter";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowRightLeft, Trash2, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const TYPE_MAP: Record<string, { label: string; color: string }> = {
  receipt: { label: "Приёмка", color: "text-emerald-700 bg-emerald-100" },
  shipment: { label: "Отгрузка", color: "text-blue-700 bg-blue-100" },
  write_off: { label: "Списание", color: "text-red-700 bg-red-100" },
  transfer: { label: "Перемещение", color: "text-purple-700 bg-purple-100" },
  return: { label: "Возврат", color: "text-orange-700 bg-orange-100" },
};

export default function Movements() {
  const { data, isLoading, refetch } = useMovements();
  const movements: any[] = data?.data ?? (Array.isArray(data) ? data : []);
  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const deleteMut = useDeleteMovement();
  const clearMut = useClearMovements();
  const { toast } = useToast();
  const [clearConfirm, setClearConfirm] = useState(false);

  async function handleDelete(id: number) {
    try {
      await deleteMut.mutateAsync(id);
      toast({ title: "Запись удалена" });
      refetch();
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleClearAll() {
    try {
      await clearMut.mutateAsync();
      toast({ title: "История движений очищена" });
      setClearConfirm(false);
      refetch();
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Движение товаров</h1>
          <p className="text-sm text-muted-foreground mt-1">История складских операций</p>
        </div>
        {isAdmin && movements.length > 0 && (
          <button onClick={() => setClearConfirm(true)} className="flex items-center gap-2 px-3 py-2 text-sm border border-destructive/40 text-destructive rounded-lg hover:bg-destructive/5">
            <Trash2 size={14} /> Очистить историю
          </button>
        )}
      </div>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Дата</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Тип</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Товар</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Склад</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Кол-во</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Документ</th>
              {isAdmin && <th className="w-10 px-4 py-3"></th>}
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={isAdmin ? 7 : 6} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>
            )}
            {!isLoading && movements.length === 0 && (
              <tr><td colSpan={isAdmin ? 7 : 6} className="text-center py-16">
                <ArrowRightLeft size={40} className="mx-auto mb-3 opacity-20 text-muted-foreground" />
                <p className="text-muted-foreground">Движений нет</p>
              </td></tr>
            )}
            {movements.map((m: any) => {
              const typeInfo = TYPE_MAP[m.movementType] ?? TYPE_MAP[m.type] ?? { label: m.movementType || m.type, color: "bg-gray-100 text-gray-700" };
              const qty = Number(m.quantity);
              const isIn = ["receipt", "return"].includes(m.movementType || m.type);
              return (
                <tr key={m.id} className="border-b border-border last:border-0 hover:bg-muted/20 group">
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {format(new Date(m.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${typeInfo.color}`}>
                      {typeInfo.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium">{m.productName ?? m.product?.name ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{m.warehouseName ?? m.warehouse?.name ?? "—"}</td>
                  <td className={`px-4 py-3 text-right font-mono font-bold ${isIn ? "text-emerald-600" : "text-red-600"}`}>
                    {isIn ? "+" : "-"}{qty}
                  </td>
                  <td className="px-4 py-3">
                    {m.documentType === "receipt" && m.documentId
                      ? <Link href="/warehouse/receipts" className="text-xs text-primary hover:underline font-medium">Приход #{m.documentId}</Link>
                      : m.documentType === "order" && m.documentId
                      ? <Link href={`/orders/${m.documentId}`} className="text-xs text-primary hover:underline font-medium">Заказ #{m.documentId}</Link>
                      : m.documentType === "write_off" && m.documentId
                      ? <Link href="/warehouse/writeoffs" className="text-xs text-primary hover:underline font-medium">Списание #{m.documentId}</Link>
                      : m.documentType === "supplier_order" && m.documentId
                      ? <Link href="/supplier-orders" className="text-xs text-primary hover:underline font-medium">Заказ пост. #{m.documentId}</Link>
                      : <span className="text-muted-foreground text-xs">{m.notes || m.note || "—"}</span>}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <button onClick={() => handleDelete(m.id)} disabled={deleteMut.isPending} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {clearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setClearConfirm(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertTriangle size={20} className="text-destructive" />
              </div>
              <h2 className="text-lg font-bold">Очистить историю?</h2>
            </div>
            <p className="text-sm text-muted-foreground">Все записи о движении товаров будут удалены безвозвратно. Это действие нельзя отменить.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setClearConfirm(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleClearAll} disabled={clearMut.isPending} className="px-4 py-2 text-sm bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 disabled:opacity-50">
                {clearMut.isPending ? "Удаление..." : "Да, очистить"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
