import { useState } from "react";
import { useSupplierOrders, useUpdateSupplierOrder, useSuppliers, useDeleteSupplierOrder, useMe } from "@/lib/api";
import { Link } from "wouter";
import { ClipboardList, ChevronDown, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  draft: { label: "Черновик", color: "bg-gray-100 text-gray-600" },
  sent: { label: "Отправлен", color: "bg-blue-100 text-blue-700" },
  confirmed: { label: "Подтверждён", color: "bg-purple-100 text-purple-700" },
  in_transit: { label: "В пути", color: "bg-orange-100 text-orange-700" },
  received: { label: "Получен", color: "bg-green-100 text-green-700" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-500" },
};

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function SupplierOrdersPage() {
  const [status, setStatus] = useState("");
  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useSupplierOrders({ status: status || undefined });
  const updateMut = useUpdateSupplierOrder();
  const deleteMut = useDeleteSupplierOrder();
  const { toast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);

  async function handleConfirmDelete(_cascade: boolean) {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync({ id: deleteTarget.id });
      refetch();
      toast({ title: "Заказ удалён и перемещён в корзину" });
      setDeleteTarget(null);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  const orders = data?.data ?? [];
  const total = data?.total ?? 0;

  async function handleChangeStatus(id: number, newStatus: string) {
    try {
      await updateMut.mutateAsync({ id, data: { status: newStatus } });
      refetch();
      toast({ title: "Статус обновлён" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Заказы поставщикам</h1>
          <p className="text-sm text-muted-foreground mt-1">Всего: {total}</p>
        </div>
      </div>

      <select className="px-3 py-2 text-sm border border-border rounded-lg bg-background" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">Все статусы</option>
        {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
      </select>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Номер</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Дата</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Поставщик</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Статус</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Сумма</th>
              <th className="w-28 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>}
            {!isLoading && orders.length === 0 && (
              <tr><td colSpan={6} className="text-center py-16">
                <ClipboardList size={40} className="mx-auto opacity-20 mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">Заказов нет</p>
              </td></tr>
            )}
            {orders.map((order: any) => {
              const st = STATUS_LABELS[order.status] ?? { label: order.status, color: "bg-gray-100 text-gray-600" };
              return (
                <tr key={order.id} className="border-b border-border last:border-0 hover:bg-muted/20 group">
                  <td className="px-4 py-3 font-mono font-medium text-primary">{order.number}</td>
                  <td className="px-4 py-3 text-muted-foreground">{format(new Date(order.createdAt), "dd.MM.yyyy", { locale: ru })}</td>
                  <td className="px-4 py-3">
                    {order.supplierName && order.supplierId
                      ? <Link href="/suppliers" className="text-primary hover:underline font-medium">{order.supplierName}</Link>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${st.color}`}>{st.label}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{fmt(order.totalCost)} ₽</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      <div className="relative group/status inline-block">
                        <button className="flex items-center gap-1 text-xs border border-border px-2 py-1 rounded hover:bg-muted">
                          Статус <ChevronDown size={12} />
                        </button>
                        <div className="absolute right-0 top-full mt-1 w-40 bg-background border border-border rounded-lg shadow-lg hidden group-hover/status:block z-10">
                          {Object.entries(STATUS_LABELS).map(([k, v]) => (
                            <button key={k} onClick={() => handleChangeStatus(order.id, k)}
                              className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted">
                              {v.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button onClick={() => setDeleteTarget({ id: order.id, name: `Заказ №${order.number}` })}
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors opacity-0 group-hover:opacity-100">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {deleteTarget && (isAdmin ? (
        <DeleteConfirmModal
          entityType="supplier_order"
          entityId={deleteTarget.id}
          entityName={deleteTarget.name}
          isDeleting={deleteMut.isPending}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleConfirmDelete}
        />
      ) : (
        <RequestDeleteModal
          entityType="supplier_order"
          entityId={deleteTarget.id}
          entityDescription={deleteTarget.name}
          onClose={() => setDeleteTarget(null)}
        />
      ))}
    </div>
  );
}
