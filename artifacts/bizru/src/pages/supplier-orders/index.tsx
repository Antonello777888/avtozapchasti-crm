import { useState } from "react";
import { useSupplierOrders, useUpdateSupplierOrder, useSuppliers, useDeleteSupplierOrder, useMe } from "@/lib/api";
import { Link, useLocation } from "wouter";
import { ClipboardList, Trash2, Send } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";
import { SortableHeader, ResetSortButton, SortState, nextSort, sortItems } from "@/components/SortableHeader";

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
  const [sort, setSort] = useState<SortState>({ key: null, dir: null });
  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useSupplierOrders({ status: status || undefined });
  const updateMut = useUpdateSupplierOrder();
  const deleteMut = useDeleteSupplierOrder();
  const { toast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [requestDeleteTarget, setRequestDeleteTarget] = useState<{ id: number; name: string } | null>(null);

  const onSort = (key: string) => setSort(prev => nextSort(prev, key));

  async function handleConfirmDelete(_cascade: boolean) {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync({ id: deleteTarget.id });
      refetch();
      toast({ title: "Заказ удалён и перемещён в корзину" });
      setDeleteTarget(null);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  const ordersRaw = data?.data ?? [];
  const total = data?.total ?? 0;

  const orders = sortItems(ordersRaw, sort, (o: any, key) => {
    switch (key) {
      case "number": return o.number ?? "";
      case "date": return new Date(o.createdAt).getTime();
      case "supplier": return o.supplierName ?? "";
      case "status": return o.status ?? "";
      case "total": return Number(o.totalCost || 0);
      default: return "";
    }
  });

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

      <div className="flex gap-3 flex-wrap">
        <select className="px-3 py-2 text-sm border border-border rounded-lg bg-background" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Все статусы</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <ResetSortButton sort={sort} onReset={() => setSort({ key: null, dir: null })} />
      </div>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <SortableHeader label="Номер" sortKey="number" sort={sort} onSort={onSort} />
              <SortableHeader label="Дата" sortKey="date" sort={sort} onSort={onSort} />
              <SortableHeader label="Поставщик" sortKey="supplier" sort={sort} onSort={onSort} />
              <SortableHeader label="Статус" sortKey="status" sort={sort} onSort={onSort} />
              <SortableHeader label="Сумма" sortKey="total" sort={sort} onSort={onSort} align="right" />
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
                  <td className="px-4 py-3 font-mono font-medium">
                    <Link href={`/supplier-orders/${order.id}`} className="text-primary hover:underline">{order.number}</Link>
                  </td>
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
                      <select
                        value={order.status}
                        onChange={e => handleChangeStatus(order.id, e.target.value)}
                        className="text-xs border border-border px-2 py-1 rounded bg-background hover:bg-muted cursor-pointer"
                        onClick={e => e.stopPropagation()}
                      >
                        {Object.entries(STATUS_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>{v.label}</option>
                        ))}
                      </select>
                      {isAdmin ? (
                        <button onClick={() => setDeleteTarget({ id: order.id, name: `Заказ №${order.number}` })}
                          className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors opacity-0 group-hover:opacity-100">
                          <Trash2 size={14} />
                        </button>
                      ) : (
                        <button onClick={() => setRequestDeleteTarget({ id: order.id, name: `Заказ поставщику №${order.number}` })}
                          className="p-1.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 rounded transition-colors opacity-0 group-hover:opacity-100">
                          <Send size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {deleteTarget && isAdmin && (
        <DeleteConfirmModal
          entityType="supplier_order"
          entityId={deleteTarget.id}
          entityName={deleteTarget.name}
          isDeleting={deleteMut.isPending}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleConfirmDelete}
        />
      )}
      {requestDeleteTarget && (
        <RequestDeleteModal
          entityType="supplier_order"
          entityId={requestDeleteTarget.id}
          entityDescription={requestDeleteTarget.name}
          onClose={() => setRequestDeleteTarget(null)}
        />
      )}
    </div>
  );
}
