import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "wouter";
import { useOrders, useUpdateOrder } from "@/lib/api";
import { Plus, Search, ShoppingCart, ChevronDown, GripVertical } from "lucide-react";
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
      const filtered = arr.filter(id => allIds.includes(id));
      const missing = allIds.filter(id => !filtered.includes(id));
      return [...filtered, ...missing];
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

export default function OrdersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page] = useState(1);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const { toast } = useToast();

  const { data, isLoading, refetch } = useOrders({ search: search || undefined, status: statusFilter || undefined, page });
  const updateOrder = useUpdateOrder();

  const orders = data?.data ?? [];
  const total = data?.total ?? 0;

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
      const newW = Math.max(col?.minWidth ?? 60, startWidth + (e.clientX - startX));
      setColWidths(prev => ({ ...prev, [id]: newW }));
    }
    function onMouseUp() { resizing.current = null; }
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return () => { document.removeEventListener("mousemove", onMouseMove); document.removeEventListener("mouseup", onMouseUp); };
  }, []);

  // ── Column drag-to-reorder ──────────────────────────────────────────────
  const [dragCol, setDragCol] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  function handleDragStart(id: string) { setDragCol(id); }
  function handleDragOver(e: React.DragEvent, id: string) { e.preventDefault(); setDragOverCol(id); }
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
  function handleDragEnd() { setDragCol(null); setDragOverCol(null); }

  // ── Inline status change ──────────────────────────────────────────────
  const [openStatusMenu, setOpenStatusMenu] = useState<number | null>(null);

  async function handleStatusChange(orderId: number, status: string) {
    try {
      await updateOrder.mutateAsync({ id: orderId, data: { status } });
      setOpenStatusMenu(null);
      refetch();
    } catch (e: any) {
      toast({ title: "Ошибка смены статуса", description: e.message, variant: "destructive" });
    }
  }

  // Close status menu on outside click
  useEffect(() => {
    if (openStatusMenu === null) return;
    function handler(e: MouseEvent) {
      const el = document.getElementById(`status-menu-${openStatusMenu}`);
      if (el && !el.contains(e.target as Node)) setOpenStatusMenu(null);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openStatusMenu]);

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
        return (
          <span className="text-muted-foreground text-sm">
            {format(new Date(order.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
          </span>
        );
      case "client":
        return order.clientName
          ? <span className="text-sm">{order.clientName}</span>
          : <span className="text-muted-foreground italic text-sm">Без клиента</span>;
      case "manager":
        return <span className="text-muted-foreground text-sm">{order.managerName || "—"}</span>;
      case "status":
        return (
          <div id={`status-menu-${order.id}`} className="relative inline-block">
            <button
              onClick={e => { e.stopPropagation(); setOpenStatusMenu(openStatusMenu === order.id ? null : order.id); }}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer hover:opacity-80 transition-opacity ${st.color}`}
            >
              {st.label}
              <ChevronDown size={10} className="opacity-60" />
            </button>
            {openStatusMenu === order.id && (
              <div className="absolute top-full left-0 mt-1 w-52 bg-background border border-border rounded-lg shadow-xl z-50">
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <button key={k} onClick={() => handleStatusChange(order.id, k)}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2 first:rounded-t-lg last:rounded-b-lg ${k === order.status ? "font-bold bg-muted/60" : ""}`}>
                    <span className={`w-2 h-2 rounded-full ${v.dot} shrink-0`} />
                    {v.label}
                  </button>
                ))}
              </div>
            )}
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
        <button
          onClick={() => setIsNewOpen(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium"
        >
          <Plus size={16} /> Новый заказ
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-56">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Поиск по номеру или клиенту..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">Все статусы</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <button
          onClick={() => {
            const defaults = Object.fromEntries(ALL_COLUMNS.map(c => [c.id, c.defaultWidth]));
            setColWidths(defaults);
            setColOrder(ALL_COLUMNS.map(c => c.id));
            localStorage.removeItem(STORAGE_KEY_ORDER);
            localStorage.removeItem(STORAGE_KEY_WIDTHS);
          }}
          className="px-3 py-2 text-xs border border-border rounded-lg text-muted-foreground hover:bg-muted transition-colors"
          title="Сбросить ширину и порядок столбцов"
        >
          Сбросить столбцы
        </button>
      </div>

      {/* Hint */}
      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <GripVertical size={12} className="opacity-50" />
        Перетаскивайте заголовки для изменения порядка · Тяните правый край заголовка для изменения ширины · Нажмите статус для смены без открытия заказа
      </p>

      {/* Table */}
      <div className="border border-border rounded-xl overflow-x-auto bg-card shadow-sm">
        <table className="text-sm" style={{ tableLayout: "fixed", width: orderedCols.reduce((s, c) => s + (colWidths[c.id] ?? c.defaultWidth), 0) + 48 }}>
          <colgroup>
            {orderedCols.map(col => (
              <col key={col.id} style={{ width: colWidths[col.id] ?? col.defaultWidth }} />
            ))}
            <col style={{ width: 48 }} />
          </colgroup>
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              {orderedCols.map(col => (
                <th
                  key={col.id}
                  draggable
                  onDragStart={() => handleDragStart(col.id)}
                  onDragOver={e => handleDragOver(e, col.id)}
                  onDrop={() => handleDrop(col.id)}
                  onDragEnd={handleDragEnd}
                  className={`relative select-none px-3 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wide cursor-grab active:cursor-grabbing whitespace-nowrap overflow-hidden transition-colors ${col.align === "right" ? "text-right" : "text-left"} ${dragOverCol === col.id && dragCol !== col.id ? "bg-primary/10" : ""}`}
                  style={{ width: colWidths[col.id] ?? col.defaultWidth }}
                >
                  <span className="flex items-center gap-1 overflow-hidden">
                    <GripVertical size={11} className="opacity-30 shrink-0" />
                    <span className="truncate">{col.label}</span>
                  </span>
                  {/* Resize handle */}
                  <div
                    className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize group z-10"
                    onMouseDown={e => onResizeMouseDown(e, col.id)}
                  >
                    <div className="absolute right-0 top-2 bottom-2 w-0.5 bg-border group-hover:bg-primary/60 transition-colors" />
                  </div>
                </th>
              ))}
              <th className="w-10 px-2 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={orderedCols.length + 1} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>
            )}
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
              <tr key={order.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                {orderedCols.map(col => (
                  <td
                    key={col.id}
                    className={`px-3 py-2.5 overflow-hidden ${col.align === "right" ? "text-right" : "text-left"}`}
                    style={{ width: colWidths[col.id] ?? col.defaultWidth, maxWidth: colWidths[col.id] ?? col.defaultWidth }}
                  >
                    {renderCell(col, order)}
                  </td>
                ))}
                <td className="px-2 py-2.5 text-center">
                  <Link href={`/orders/${order.id}`} className="text-muted-foreground hover:text-primary transition-colors text-xs font-medium">
                    →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <NewOrderModal open={isNewOpen} onClose={() => setIsNewOpen(false)} />
    </div>
  );
}
