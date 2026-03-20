import { useState } from "react";
import { Trash2, X, AlertTriangle, Package, CheckSquare, Square, Warehouse } from "lucide-react";

interface ReceiptItem {
  id: number;
  productId: number | null;
  productName: string;
  productArticle: string;
  quantity: string | number;
  costPrice: string | number;
}

interface ReceiptDeleteModalProps {
  receiptId: number;
  receiptNumber: string | number;
  receiptStatus: string;
  warehouseName?: string;
  items: ReceiptItem[];
  isDeleting: boolean;
  onClose: () => void;
  onDelete: (removeStockItemIds: number[]) => void;
}

export function ReceiptDeleteModal({
  receiptId,
  receiptNumber,
  receiptStatus,
  warehouseName,
  items,
  isDeleting,
  onClose,
  onDelete,
}: ReceiptDeleteModalProps) {
  const isPosted = receiptStatus === "posted";
  const [selectedIds, setSelectedIds] = useState<Set<number>>(
    isPosted ? new Set(items.map(i => i.id)) : new Set()
  );
  const [removeFromStock, setRemoveFromStock] = useState(isPosted);

  const allSelected = items.length > 0 && items.every(i => selectedIds.has(i.id));
  const someSelected = selectedIds.size > 0;

  function toggleItem(id: number) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(items.map(i => i.id)));
  }

  const fmt = (n: any) =>
    Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function handleConfirm() {
    const itemIdsToRemove = (isPosted && removeFromStock) ? Array.from(selectedIds) : [];
    onDelete(itemIdsToRemove);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-xl mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
              <Trash2 size={16} className="text-red-600" />
            </div>
            <div>
              <h2 className="font-bold text-base">Удаление поступления</h2>
              <p className="text-xs text-muted-foreground font-mono">№{receiptNumber}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
          {/* Warning */}
          <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 dark:bg-red-950/30 dark:border-red-800">
            <AlertTriangle size={16} className="text-red-600 shrink-0 mt-0.5" />
            <p className="text-sm text-red-700 dark:text-red-400">
              Поступление будет перемещено в корзину. Это действие можно отменить из раздела администратора.
            </p>
          </div>

          {/* Posted receipt — offer stock reversal */}
          {isPosted && items.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Снять товары с остатков?</p>
                {warehouseName && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Warehouse size={12} />
                    {warehouseName}
                  </div>
                )}
              </div>

              {/* Toggle remove from stock */}
              <div className="space-y-2">
                <label className="flex items-start gap-3 p-3 border border-border rounded-xl cursor-pointer hover:bg-muted/30 transition-colors">
                  <input type="radio" checked={!removeFromStock} onChange={() => setRemoveFromStock(false)} className="mt-0.5" />
                  <div>
                    <div className="text-sm font-medium">Только удалить документ</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Товары останутся на остатках склада
                    </div>
                  </div>
                </label>
                <label className="flex items-start gap-3 p-3 border border-red-200 rounded-xl cursor-pointer hover:bg-red-50/50 transition-colors dark:border-red-800 dark:hover:bg-red-950/20">
                  <input type="radio" checked={removeFromStock} onChange={() => setRemoveFromStock(true)} className="mt-0.5" />
                  <div>
                    <div className="text-sm font-medium text-red-700 dark:text-red-400">Удалить документ и снять с остатков</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Выберите товары ниже, которые нужно убрать со склада
                    </div>
                  </div>
                </label>
              </div>

              {/* Item checklist — visible when removeFromStock = true */}
              {removeFromStock && (
                <div className="border border-border rounded-xl overflow-hidden">
                  {/* Select all */}
                  <div
                    className="flex items-center gap-3 px-4 py-2.5 bg-muted/40 border-b border-border cursor-pointer hover:bg-muted/60 transition-colors select-none"
                    onClick={toggleAll}
                  >
                    {allSelected
                      ? <CheckSquare size={15} className="text-primary shrink-0" />
                      : <Square size={15} className="text-muted-foreground shrink-0" />}
                    <span className="text-xs font-semibold flex-1">
                      {allSelected ? "Снять отметку со всех" : "Выбрать все товары"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {selectedIds.size} из {items.length}
                    </span>
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-border max-h-52 overflow-y-auto">
                    {items.map(item => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-muted/30 transition-colors select-none"
                        onClick={() => toggleItem(item.id)}
                      >
                        {selectedIds.has(item.id)
                          ? <CheckSquare size={15} className="text-primary shrink-0" />
                          : <Square size={15} className="text-muted-foreground shrink-0" />}
                        <Package size={13} className="text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{item.productName || "—"}</div>
                          {item.productArticle && (
                            <div className="text-xs text-muted-foreground font-mono">{item.productArticle}</div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-medium tabular-nums">{fmt(item.quantity)} шт.</div>
                          <div className="text-xs text-muted-foreground tabular-nums">{fmt(item.costPrice)} ₽/шт.</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {removeFromStock && someSelected && (
                <p className="text-xs text-orange-600 dark:text-orange-400">
                  Выбрано {selectedIds.size} {selectedIds.size === 1 ? "товар" : "товаров"} — их количество будет вычтено с остатков склада.
                </p>
              )}
            </div>
          )}

          {/* Draft/cancelled receipt — simple info */}
          {(!isPosted || items.length === 0) && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/30 rounded-xl px-4 py-3">
              <Package size={14} />
              {!isPosted
                ? "Поступление ещё не проведено — снятие с остатков не требуется."
                : "В поступлении нет позиций товаров."}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-border justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted font-medium transition-colors"
          >
            Отмена
          </button>
          <button
            onClick={handleConfirm}
            disabled={isDeleting}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 font-medium flex items-center gap-2 transition-colors"
          >
            <Trash2 size={14} />
            {isDeleting
              ? "Удаление..."
              : removeFromStock && someSelected
                ? `Удалить и снять ${selectedIds.size} тов. с остатков`
                : "Удалить поступление"}
          </button>
        </div>
      </div>
    </div>
  );
}
