import { useState } from "react";
import { useTrash, useClearTrash, useDeleteTrashItem } from "@/lib/api";
import { Trash2, AlertTriangle, X, Clock, Filter, RefreshCw, Package, User, Truck, ShoppingCart, FileText, ArrowDownCircle, RotateCcw } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

const ENTITY_LABELS: Record<string, { label: string; plural: string; icon: any; color: string }> = {
  order:          { label: "Заказ",             plural: "Заказы",          icon: ShoppingCart,   color: "text-blue-600 bg-blue-50" },
  client:         { label: "Клиент",            plural: "Клиенты",         icon: User,           color: "text-green-600 bg-green-50" },
  supplier:       { label: "Поставщик",         plural: "Поставщики",      icon: Truck,          color: "text-orange-600 bg-orange-50" },
  product:        { label: "Товар",             plural: "Товары",          icon: Package,        color: "text-purple-600 bg-purple-50" },
  supplier_order: { label: "Заказ поставщику",  plural: "Заказы поставщикам", icon: FileText,    color: "text-teal-600 bg-teal-50" },
  receipt:        { label: "Приход",            plural: "Приходные накладные", icon: ArrowDownCircle, color: "text-indigo-600 bg-indigo-50" },
  writeoff:       { label: "Списание",          plural: "Списания",        icon: RotateCcw,      color: "text-red-600 bg-red-50" },
};

const TYPE_FILTERS = [
  { value: "", label: "Все типы" },
  ...Object.entries(ENTITY_LABELS).map(([k, v]) => ({ value: k, label: v.plural })),
];

export default function TrashPage() {
  const [typeFilter, setTypeFilter] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const { toast } = useToast();

  const { data: items = [], isLoading, refetch } = useTrash(typeFilter || undefined);
  const clearMut = useClearTrash();
  const deleteMut = useDeleteTrashItem();

  async function handleClearTrash() {
    try {
      await clearMut.mutateAsync();
      setConfirmClear(false);
      toast({ title: "Корзина очищена" });
      refetch();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  async function handleDeleteItem(id: number, name: string) {
    try {
      await deleteMut.mutateAsync(id);
      toast({ title: `«${name}» удалён навсегда` });
      refetch();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  const grouped = Object.entries(
    items.reduce<Record<string, any[]>>((acc, item) => {
      const t = item.entityType || "other";
      if (!acc[t]) acc[t] = [];
      acc[t].push(item);
      return acc;
    }, {})
  );

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Trash2 size={24} className="text-muted-foreground" />
            Корзина
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Удалённые документы хранятся 30 дней, затем удаляются автоматически
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-lg text-sm hover:bg-muted">
            <RefreshCw size={14} /> Обновить
          </button>
          {items.length > 0 && (
            <button onClick={() => setConfirmClear(true)}
              className="flex items-center gap-1.5 px-3 py-2 border border-red-300 text-red-600 rounded-lg text-sm hover:bg-red-50 dark:hover:bg-red-950/20 font-medium">
              <Trash2 size={14} /> Очистить корзину
            </button>
          )}
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        {TYPE_FILTERS.map(f => (
          <button key={f.value} onClick={() => setTypeFilter(f.value)}
            className={`px-3 py-1.5 text-xs rounded-full border font-medium transition-colors ${typeFilter === f.value ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted text-muted-foreground"}`}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 dark:bg-amber-950/20 dark:border-amber-800">
        <Clock size={16} className="text-amber-600 shrink-0 mt-0.5" />
        <p className="text-sm text-amber-700 dark:text-amber-400">
          Все элементы корзины хранятся <strong>30 дней</strong> с момента удаления. По истечении срока данные удаляются безвозвратно.
        </p>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="text-center py-16 text-muted-foreground">Загрузка...</div>
      )}

      {/* Empty */}
      {!isLoading && items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground">
          <Trash2 size={48} className="opacity-15" />
          <p className="font-medium text-lg">Корзина пуста</p>
          <p className="text-sm">Удалённые документы будут отображаться здесь</p>
        </div>
      )}

      {/* Items grouped by type */}
      {!isLoading && grouped.map(([type, groupItems]) => {
        const meta = ENTITY_LABELS[type] ?? { label: type, plural: type, icon: FileText, color: "text-gray-600 bg-gray-50" };
        const Icon = meta.icon;
        return (
          <div key={type} className="border border-border rounded-xl overflow-hidden">
            {/* Group header */}
            <div className="flex items-center gap-2 px-4 py-3 bg-muted/40 border-b border-border">
              <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${meta.color}`}>
                <Icon size={14} />
              </span>
              <span className="font-semibold text-sm">{meta.plural}</span>
              <span className="ml-auto text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{groupItems.length} шт.</span>
            </div>

            {/* Items */}
            <div className="divide-y divide-border">
              {groupItems.map((item: any) => {
                const expiresAt = new Date(item.expiresAt);
                const deletedAt = new Date(item.deletedAt);
                const isExpiringSoon = expiresAt.getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000;
                return (
                  <div key={item.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/20 transition-colors group">
                    {/* Name + number */}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm truncate">{item.entityName || `${meta.label} #${item.entityId}`}</div>
                      {item.entityNumber && item.entityNumber !== String(item.entityId) && (
                        <div className="text-xs text-muted-foreground font-mono mt-0.5">{item.entityNumber}</div>
                      )}
                    </div>

                    {/* Deleted at */}
                    <div className="text-right shrink-0 hidden sm:block">
                      <div className="text-xs text-muted-foreground">
                        Удалено {formatDistanceToNow(deletedAt, { addSuffix: true, locale: ru })}
                      </div>
                      <div className="text-xs mt-0.5">
                        <span className={isExpiringSoon ? "text-red-500 font-medium" : "text-muted-foreground"}>
                          {isExpiringSoon ? "⚠ " : ""}Удалится {format(expiresAt, "dd.MM.yyyy", { locale: ru })}
                        </span>
                      </div>
                    </div>

                    {/* Delete button */}
                    <button
                      onClick={() => handleDeleteItem(item.id, item.entityName || `${meta.label} #${item.entityId}`)}
                      disabled={deleteMut.isPending}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                      title="Удалить навсегда"
                    >
                      <X size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Clear confirm modal */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60" onClick={() => setConfirmClear(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle size={18} className="text-red-600" />
              </div>
              <div>
                <h2 className="font-bold">Очистить корзину?</h2>
                <p className="text-sm text-muted-foreground">Все {items.length} элементов будут удалены навсегда</p>
              </div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-5 dark:bg-red-950/30 dark:border-red-800">
              <p className="text-sm text-red-700 dark:text-red-400">Это действие необратимо. Восстановить данные будет невозможно.</p>
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setConfirmClear(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted font-medium">Отмена</button>
              <button onClick={handleClearTrash} disabled={clearMut.isPending}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 font-medium flex items-center gap-2">
                <Trash2 size={14} />
                {clearMut.isPending ? "Очистка..." : "Очистить навсегда"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
