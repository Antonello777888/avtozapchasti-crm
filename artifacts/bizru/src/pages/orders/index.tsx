import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "wouter";
import { useOrders, useUpdateOrder, useDeleteOrder, useMe, apiGet } from "@/lib/api";
import { Plus, Search, ShoppingCart, ChevronDown, GripVertical, Trash2, AlertTriangle, X, FileText, CreditCard, ArrowDownCircle, Send, RotateCcw, Package, ChevronsUpDown, ChevronUp } from "lucide-react";
import { SortState, nextSort, sortItems, ResetSortButton } from "@/components/SortableHeader";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import NewOrderModal from "./NewOrderModal";

const STATUS_LABELS: Record<string, { label: string; color: string; dot: string }> = {
  new: { label: "Новый", color: "bg-blue-100 text-blue-700", dot: "bg-blue-500" },
  in_work: { label: "В работе", color: "bg-yellow-100 text-yellow-700", dot: "bg-yellow-500" },
  issued: { label: "Выдано", color: "bg-green-100 text-green-700", dot: "bg-green-500" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-600", dot: "bg-gray-400" },
  return: { label: "Возврат", color: "bg-red-100 text-red-700", dot: "bg-red-500" },
  issued_to_realize: { label: "Выдано на реал.", color: "bg-orange-100 text-orange-700", dot: "bg-orange-500" },
  invoiced: { label: "Выставлен счёт", color: "bg-purple-100 text-purple-700", dot: "bg-purple-500" },
  debt: { label: "Долг", color: "bg-red-100 text-red-900", dot: "bg-red-700" },
  realized_not_issued: { label: "Реализован, не выдан", color: "bg-teal-100 text-teal-700", dot: "bg-teal-500" },
};

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type ColDef = { id: string; label: string; defaultWidth: number; minWidth: number; align: "left" | "right" };

const ALL_COLUMNS: ColDef[] = [
  { id: "number",  label: "Номер",    defaultWidth: 130, minWidth: 80,  align: "left"  },
  { id: "date",    label: "Дата",     defaultWidth: 145, minWidth: 100, align: "left"  },
  { id: "client",  label: "Клиент",   defaultWidth: 190, minWidth: 100, align: "left"  },
  { id: "manager", label: "Менеджер", defaultWidth: 140, minWidth: 90,  align: "left"  },
  { id: "status",  label: "Статус",   defaultWidth: 165, minWidth: 130, align: "left"  },
  { id: "total",   label: "Сумма",    defaultWidth: 120, minWidth: 80,  align: "right" },
  { id: "paid",    label: "Оплачено", defaultWidth: 120, minWidth: 80,  align: "right" },
  { id: "debt",    label: "Долг",     defaultWidth: 120, minWidth: 80,  align: "right" },
];

const STORAGE_KEY_ORDER  = "orders_col_order";
const STORAGE_KEY_WIDTHS = "orders_col_widths";

function loadColOrder(): string[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_ORDER);
    if (saved) {
      const arr = JSON.parse(saved) as string[];
      const allIds = ALL_COLUMNS.map(c => c.id);
      return [...arr.filter(id => allIds.includes(id)), ...allIds.filter(id => !arr.includes(id))];
    }
  } catch {}
  return ALL_COLUMNS.map(c => c.id);
}

function loadColWidths(): Record<string, number> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_WIDTHS);
    if (saved) return JSON.parse(saved);
  } catch {}
  return Object.fromEntries(ALL_COLUMNS.map(c => [c.id, c.defaultWidth]));
}

interface DeleteModal {
  orderId: number;
  orderNumber: string;
  loading: boolean;
  cascade: boolean;
  docs: {
    payments: any[];
    extras: any[];
    realizations: any[];
    returns: any[];
    supplierOrders: any[];
  } | null;
}

export default function OrdersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page] = useState(1);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: null, dir: null });
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useOrders({ search: search || undefined, status: statusFilter || undefined, page });
  const updateOrder = useUpdateOrder();
  const deleteOrder = useDeleteOrder();
  const [requestDeleteOrder, setRequestDeleteOrder] = useState<{ id: number; number: string } | null>(null);

  const ordersRaw = data?.data ?? [];
  const total = data?.total ?? 0;

  const onSortOrder = (key: string) => setSort(prev => nextSort(prev, key));
  const orders = sortItems(ordersRaw, sort, (o: any, key) => {
    switch (key) {
      case "number": return o.number ?? "";
      case "date": return new Date(o.createdAt).getTime();
      case "client": return o.clientName ?? "";
      case "manager": return o.managerName ?? "";
      case "status": return o.status ?? "";
      case "total": return Number(o.totalRevenue || 0);
      case "paid": return Number(o.totalPaid || 0);
      case "debt": return Math.max(0, Number(o.totalRevenue || 0) - Number(o.totalPaid || 0));
      default: return "";
    }
  });

  // ── Column config ──────────────────────────────────────────────
  const [colOrder, setColOrder] = useState<string[]>(loadColOrder);
  const [colWidths, setColWidths] = useState<Record<string, number>>(loadColWidths);

  useEffect(() => { localStorage.setItem(STORAGE_KEY_ORDER, JSON.stringify(colOrder)); }, [colOrder]);
  useEffect(() => { localStorage.setItem(STORAGE_KEY_WIDTHS, JSON.stringify(colWidths)); }, [colWidths]);

  // ── Column resize ──────────────────────────────────────────────
  const resizing = useRef<{ id: string; startX: number; startWidth: number } | null>(null);

  const onResizeMouseDown = useCallback((e: React.MouseEvent, colId: string) => {
    e.preventDefault();
    e.stopPropagation();
    resizing.current = { id: colId, startX: e.clientX, startWidth: colWidths[colId] ?? 100 };
  }, [colWidths]);

  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!resizing.current) return;
      const { id, startX, startWidth } = resizing.current;
      const col = ALL_COLUMNS.find(c => c.id === id);
      setColWidths(prev => ({ ...prev, [id]: Math.max(col?.minWidth ?? 60, startWidth + (e.clientX - startX)) }));
    }
    function onMouseUp() { resizing.current = null; }
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return () => { document.removeEventListener("mousemove", onMouseMove); document.removeEventListener("mouseup", onMouseUp); };
  }, []);

  // ── Column drag-to-reorder ──────────────────────────────────────────────
  const [dragCol, setDragCol] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  function handleDrop(id: string) {
    if (!dragCol || dragCol === id) { setDragCol(null); setDragOverCol(null); return; }
    setColOrder(prev => {
      const arr = [...prev];
      const from = arr.indexOf(dragCol);
      const to = arr.indexOf(id);
      if (from < 0 || to < 0) return arr;
      arr.splice(from, 1);
      arr.splice(to, 0, dragCol);
      return arr;
    });
    setDragCol(null);
    setDragOverCol(null);
  }

  // ── Inline status change ──────────────────────────────────────────────
  const [openStatusMenu, setOpenStatusMenu] = useState<number | null>(null);
  const [statusMenuPos, setStatusMenuPos] = useState<{ top: number; left: number } | null>(null);

  async function handleStatusChange(orderId: number, status: string) {
    try {
      await updateOrder.mutateAsync({ id: orderId, data: { status } });
      setOpenStatusMenu(null);
      refetch();
    } catch (e: any) {
      toast({ title: "Ошибка смены статуса", description: e.message, variant: "destructive" });
    }
  }

  useEffect(() => {
    if (openStatusMenu === null) return;
    function handler(e: MouseEvent) {
      const trigger = document.getElementById(`status-menu-${openStatusMenu}`);
      const portal = document.getElementById("status-menu-portal");
      const target = e.target as Node;
      if (trigger && trigger.contains(target)) return;
      if (portal && portal.contains(target)) return;
      setOpenStatusMenu(null);
      setStatusMenuPos(null);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openStatusMenu]);

  // ── Delete modal ──────────────────────────────────────────────
  const [deleteModal, setDeleteModal] = useState<DeleteModal | null>(null);

  async function openDeleteModal(order: any) {
    setDeleteModal({ orderId: order.id, orderNumber: order.number, loading: true, cascade: false, docs: null });
    try {
      const docs = await apiGet<any>(`/orders/${order.id}/linked-documents`);
      setDeleteModal(prev => prev ? { ...prev, loading: false, docs } : null);
    } catch {
      setDeleteModal(prev => prev ? { ...prev, loading: false, docs: { payments: [], extras: [], realizations: [], returns: [], supplierOrders: [] } } : null);
    }
  }

  async function confirmDelete() {
    if (!deleteModal) return;
    try {
      await deleteOrder.mutateAsync({
        id: deleteModal.orderId,
        selectedGroups: deleteModal.cascade ? { realizations: true, returns: true, payments: true, supplierOrders: true, extras: true } : undefined,
      });
      setDeleteModal(null);
      toast({ title: `Заказ ${deleteModal.orderNumber} удалён` });
      refetch();
    } catch (e: any) {
      toast({ title: "Ошибка удаления", description: e.message, variant: "destructive" });
    }
  }

  const hasLinkedDocs = deleteModal?.docs && (
    deleteModal.docs.payments.length > 0 ||
    deleteModal.docs.extras.length > 0 ||
    deleteModal.docs.realizations.length > 0 ||
    deleteModal.docs.returns.length > 0 ||
    deleteModal.docs.supplierOrders.length > 0
  );

  // ── Ordered columns ──────────────────────────────────────────────
  const orderedCols = colOrder.map(id => ALL_COLUMNS.find(c => c.id === id)!).filter(Boolean);

  // ── Render cell ──────────────────────────────────────────────
  function renderCell(col: ColDef, order: any) {
    const debt = Math.max(0, Number(order.totalRevenue || 0) - Number(order.totalPaid || 0));
    const st = STATUS_LABELS[order.status] ?? { label: order.status, color: "bg-gray-100 text-gray-600", dot: "bg-gray-400" };

    switch (col.id) {
      case "number":
        return (
          <Link href={`/orders/${order.id}`} className="font-mono text-primary hover:underline font-semibold text-sm">
            {order.number}
          </Link>
        );
      case "date":
        return <span className="text-muted-foreground text-sm">{format(new Date(order.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}</span>;
      case "client":
        return order.clientName && order.clientId
          ? <Link href={`/clients/${order.clientId}`} className="text-sm text-primary hover:underline font-medium" onClick={e => e.stopPropagation()}>{order.clientName}</Link>
          : <span className="text-muted-foreground italic text-sm">Без клиента</span>;
      case "manager":
        return <span className="text-muted-foreground text-sm">{order.managerName || "—"}</span>;
      case "status":
        return (
          <div id={`status-menu-${order.id}`} className="inline-block">
            <button
              onClick={e => {
                e.stopPropagation();
                if (openStatusMenu === order.id) { setOpenStatusMenu(null); setStatusMenuPos(null); }
                else {
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setStatusMenuPos({ top: rect.bottom + 4, left: rect.left });
                  setOpenStatusMenu(order.id);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer hover:opacity-80 transition-opacity ${st.color}`}
            >
              {st.label} <ChevronDown size={10} className="opacity-60" />
            </button>
          </div>
        );
      case "total":
        return <span className="font-mono text-sm font-medium">{fmt(order.totalRevenue)} ₽</span>;
      case "paid":
        return (
          <span className={`font-mono text-sm font-semibold ${Number(order.totalPaid || 0) > 0 ? "text-green-600" : "text-muted-foreground"}`}>
            {fmt(order.totalPaid || 0)} ₽
          </span>
        );
      case "debt":
        return debt > 0
          ? <span className="font-mono text-sm font-bold text-red-600">{fmt(debt)} ₽</span>
          : <span className="font-mono text-sm text-green-500 font-medium">✓ 0,00 ₽</span>;
      default:
        return null;
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Заказы покупателей</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Всего: {total} заказов</p>
        </div>
        <button onClick={() => setIsNewOpen(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Новый заказ
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-56">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Поиск по номеру или клиенту..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">Все статусы</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button onClick={() => {
          setColWidths(Object.fromEntries(ALL_COLUMNS.map(c => [c.id, c.defaultWidth])));
          setColOrder(ALL_COLUMNS.map(c => c.id));
          localStorage.removeItem(STORAGE_KEY_ORDER);
          localStorage.removeItem(STORAGE_KEY_WIDTHS);
        }} className="px-3 py-2 text-xs border border-border rounded-lg text-muted-foreground hover:bg-muted">
          Сбросить столбцы
        </button>
        <ResetSortButton sort={sort} onReset={() => setSort({ key: null, dir: null })} />
      </div>

      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <GripVertical size={12} className="opacity-50" />
        Перетаскивайте заголовки · Тяните правый край для изменения ширины · Нажмите статус для смены без открытия заказа
      </p>

      {/* Table */}
      <div className="border border-border rounded-xl overflow-x-auto bg-card shadow-sm">
        <table className="text-sm" style={{ tableLayout: "fixed", width: orderedCols.reduce((s, c) => s + (colWidths[c.id] ?? c.defaultWidth), 0) + 80 }}>
          <colgroup>
            {orderedCols.map(col => <col key={col.id} style={{ width: colWidths[col.id] ?? col.defaultWidth }} />)}
            <col style={{ width: 80 }} />
          </colgroup>
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              {orderedCols.map(col => {
                const colSort = sort.key === col.id ? sort.dir : null;
                return (
                  <th key={col.id} draggable
                    onDragStart={() => setDragCol(col.id)}
                    onDragOver={e => { e.preventDefault(); setDragOverCol(col.id); }}
                    onDrop={() => handleDrop(col.id)}
                    onDragEnd={() => { setDragCol(null); setDragOverCol(null); }}
                    className={`relative select-none px-3 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wide cursor-grab active:cursor-grabbing whitespace-nowrap overflow-hidden transition-colors ${col.align === "right" ? "text-right" : "text-left"} ${dragOverCol === col.id && dragCol !== col.id ? "bg-primary/10" : ""} ${sort.key === col.id ? "text-primary" : ""}`}
                    style={{ width: colWidths[col.id] ?? col.defaultWidth }}>
                    <span className={`flex items-center gap-1 overflow-hidden ${col.align === "right" ? "justify-end" : ""}`}>
                      <GripVertical size={11} className="opacity-30 shrink-0" />
                      <span className="truncate">{col.label}</span>
                      <button
                        onMouseDown={e => e.stopPropagation()}
                        onClick={e => { e.stopPropagation(); onSortOrder(col.id); }}
                        className={`shrink-0 hover:text-primary transition-colors ${colSort ? "text-primary" : "opacity-30 hover:opacity-100"}`}
                        title="Сортировка"
                      >
                        {colSort === "asc" ? <ChevronUp size={11} /> : colSort === "desc" ? <ChevronDown size={11} /> : <ChevronsUpDown size={11} />}
                      </button>
                    </span>
                    <div className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize group z-10" onMouseDown={e => onResizeMouseDown(e, col.id)}>
                      <div className="absolute right-0 top-2 bottom-2 w-0.5 bg-border group-hover:bg-primary/60 transition-colors" />
                    </div>
                  </th>
                );
              })}
              <th className="w-20 px-2 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">Действия</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={orderedCols.length + 1} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>}
            {!isLoading && orders.length === 0 && (
              <tr>
                <td colSpan={orderedCols.length + 1} className="text-center py-16">
                  <div className="flex flex-col items-center gap-3 text-muted-foreground">
                    <ShoppingCart size={40} className="opacity-20" />
                    <p className="font-medium">Заказов нет</p>
                    <p className="text-xs">Создайте первый заказ или измените фильтр</p>
                  </div>
                </td>
              </tr>
            )}
            {orders.map((order: any) => (
              <tr key={order.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors group">
                {orderedCols.map(col => (
                  <td key={col.id}
                    className={`px-3 py-2.5 overflow-hidden ${col.align === "right" ? "text-right" : "text-left"}`}
                    style={{ width: colWidths[col.id] ?? col.defaultWidth, maxWidth: colWidths[col.id] ?? col.defaultWidth }}>
                    {renderCell(col, order)}
                  </td>
                ))}
                <td className="px-2 py-2.5 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <Link href={`/orders/${order.id}`} className="text-muted-foreground hover:text-primary transition-colors text-xs font-medium">
                      →
                    </Link>
                    {isAdmin ? (
                      <button
                        onClick={() => openDeleteModal(order)}
                        className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                        title="Удалить заказ"
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : (
                      <button
                        onClick={() => setRequestDeleteOrder({ id: order.id, number: order.number })}
                        className="text-muted-foreground hover:text-amber-600 transition-colors opacity-0 group-hover:opacity-100"
                        title="Запросить удаление"
                      >
                        <Send size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <NewOrderModal open={isNewOpen} onClose={() => setIsNewOpen(false)} />

      {/* ── Delete Confirmation Modal ─────────────────────────────────────── */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDeleteModal(null)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg mx-4">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
                  <Trash2 size={16} className="text-red-600" />
                </div>
                <div>
                  <h2 className="font-bold text-base">Удаление заказа</h2>
                  <p className="text-xs text-muted-foreground font-mono">#{deleteModal.orderNumber}</p>
                </div>
              </div>
              <button onClick={() => setDeleteModal(null)}><X size={18} className="text-muted-foreground" /></button>
            </div>

            <div className="px-6 py-5 space-y-5">
              {/* Warning */}
              <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 dark:bg-red-950/30 dark:border-red-800">
                <AlertTriangle size={16} className="text-red-600 shrink-0 mt-0.5" />
                <p className="text-sm text-red-700 dark:text-red-400">Это действие необратимо. Удалённые данные невозможно восстановить.</p>
              </div>

              {/* Linked documents */}
              {deleteModal.loading ? (
                <div className="text-center py-6 text-muted-foreground text-sm">Загрузка связанных документов...</div>
              ) : (
                <>
                  {hasLinkedDocs ? (
                    <div>
                      <p className="text-sm font-semibold mb-3">Связанные документы этого заказа:</p>
                      <div className="space-y-1.5 border border-border rounded-xl overflow-hidden">
                        {deleteModal.docs!.payments.length > 0 && (
                          <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30">
                            <CreditCard size={14} className="text-green-600 shrink-0" />
                            <span className="text-sm flex-1">Платежи</span>
                            <span className="text-sm font-semibold text-green-600">{deleteModal.docs!.payments.length} шт.</span>
                            <span className="text-xs text-muted-foreground">
                              ({fmt(deleteModal.docs!.payments.reduce((s: number, p: any) => s + Number(p.totalAmount || 0), 0))} ₽)
                            </span>
                          </div>
                        )}
                        {deleteModal.docs!.extras.length > 0 && (
                          <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-t border-border">
                            <ArrowDownCircle size={14} className="text-orange-500 shrink-0" />
                            <span className="text-sm flex-1">Доп. доходы / расходы</span>
                            <span className="text-sm font-semibold text-orange-500">{deleteModal.docs!.extras.length} шт.</span>
                          </div>
                        )}
                        {deleteModal.docs!.realizations.length > 0 && (
                          <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-t border-border">
                            <Send size={14} className="text-blue-600 shrink-0" />
                            <span className="text-sm flex-1">Реализации (движения склада будут отменены)</span>
                            <span className="text-sm font-semibold text-blue-600">{deleteModal.docs!.realizations.length} шт.</span>
                          </div>
                        )}
                        {deleteModal.docs!.returns.length > 0 && (
                          <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-t border-border">
                            <RotateCcw size={14} className="text-red-500 shrink-0" />
                            <span className="text-sm flex-1">Возвраты</span>
                            <span className="text-sm font-semibold text-red-500">{deleteModal.docs!.returns.length} шт.</span>
                          </div>
                        )}
                        {deleteModal.docs!.supplierOrders.length > 0 && (
                          <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-t border-border">
                            <Package size={14} className="text-orange-600 shrink-0" />
                            <span className="text-sm flex-1">Заказы поставщику</span>
                            <span className="text-sm font-semibold text-orange-600">{deleteModal.docs!.supplierOrders.length} шт.</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/30 rounded-xl px-4 py-3">
                      <FileText size={14} />
                      У этого заказа нет связанных документов
                    </div>
                  )}

                  {/* Cascade option */}
                  <div className="space-y-2">
                    <p className="text-sm font-semibold">Что удалить?</p>
                    <label className="flex items-start gap-3 p-3 border border-border rounded-xl cursor-pointer hover:bg-muted/30 transition-colors">
                      <input type="radio" name="cascade" checked={!deleteModal.cascade}
                        onChange={() => setDeleteModal(prev => prev ? { ...prev, cascade: false } : null)}
                        className="mt-0.5" />
                      <div>
                        <div className="text-sm font-medium">Только заказ и его позиции</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Связанные документы останутся в системе (платежи, реализации и т.д.)
                        </div>
                      </div>
                    </label>
                    <label className={`flex items-start gap-3 p-3 border rounded-xl cursor-pointer transition-colors ${!hasLinkedDocs ? "opacity-40 pointer-events-none border-border" : "border-red-200 hover:bg-red-50/50 dark:border-red-800 dark:hover:bg-red-950/20"}`}>
                      <input type="radio" name="cascade" checked={deleteModal.cascade}
                        onChange={() => setDeleteModal(prev => prev ? { ...prev, cascade: true } : null)}
                        className="mt-0.5" disabled={!hasLinkedDocs} />
                      <div>
                        <div className="text-sm font-medium text-red-700 dark:text-red-400">Заказ и все связанные документы</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {hasLinkedDocs
                            ? "Все платежи, реализации, возвраты и заказы поставщику будут удалены. Складские движения будут отменены."
                            : "Нет связанных документов для удаления"}
                        </div>
                      </div>
                    </label>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex gap-3 px-6 py-4 border-t border-border justify-end">
              <button onClick={() => setDeleteModal(null)}
                className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted font-medium">
                Отмена
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleteModal.loading || deleteOrder.isPending}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 font-medium flex items-center gap-2"
              >
                <Trash2 size={14} />
                {deleteOrder.isPending ? "Удаление..." : deleteModal.cascade ? "Удалить заказ и документы" : "Удалить заказ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status dropdown portal — renders above all content including overflow containers */}
      {openStatusMenu !== null && statusMenuPos && createPortal(
        <div
          id={`status-menu-portal`}
          style={{ position: "fixed", top: statusMenuPos.top, left: statusMenuPos.left, zIndex: 9999 }}
          className="w-52 bg-background border border-border rounded-lg shadow-2xl"
          onMouseDown={e => e.stopPropagation()}
        >
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <button key={k} onClick={() => handleStatusChange(openStatusMenu, k)}
              className={`w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2 first:rounded-t-lg last:rounded-b-lg ${orders.find(o => o.id === openStatusMenu)?.status === k ? "font-bold bg-muted/60" : ""}`}>
              <span className={`w-2 h-2 rounded-full ${v.dot} shrink-0`} /> {v.label}
            </button>
          ))}
        </div>,
        document.body
      )}
      {requestDeleteOrder && (
        <RequestDeleteModal
          entityType="order"
          entityId={requestDeleteOrder.id}
          entityDescription={`Заказ #${requestDeleteOrder.number}`}
          onClose={() => setRequestDeleteOrder(null)}
        />
      )}
    </div>
  );
}
