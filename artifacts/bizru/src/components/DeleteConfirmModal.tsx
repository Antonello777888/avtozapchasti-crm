import { useState } from "react";
import { AlertTriangle, Trash2, X, FileText, ShoppingCart, Package, ClipboardList, ArrowRightLeft, Loader2 } from "lucide-react";
import { useLinkedDocuments } from "@/lib/api";

export type DeleteEntityType = "client" | "supplier" | "product" | "supplier_order" | "receipt" | "writeoff";

interface DeleteConfirmModalProps {
  entityType: DeleteEntityType;
  entityId: number | null;
  entityName: string;
  isDeleting: boolean;
  onClose: () => void;
  onDelete: (cascade: boolean) => Promise<void>;
}

const ENTITY_LABELS: Record<DeleteEntityType, string> = {
  client: "клиента", supplier: "поставщика", product: "товар",
  supplier_order: "заказ поставщику", receipt: "приходную накладную", writeoff: "запись о списании",
};

const CASCADE_SUPPORTED: Record<DeleteEntityType, boolean> = {
  client: true, supplier: true, product: false,
  supplier_order: false, receipt: false, writeoff: false,
};

const STATUS_MAP: Record<string, string> = {
  new: "Новый", in_work: "В работе", issued: "Выдано", cancelled: "Отменён",
  return: "Возврат", issued_to_realize: "Выдано на реал.", invoiced: "Выставлен счёт",
  debt: "Долг", realized_not_issued: "Реализован", draft: "Черновик",
  posted: "Проведён", sent: "Отправлен", confirmed: "Подтверждён",
  in_transit: "В пути", received: "Получен",
};

function DocList({ title, icon: Icon, items, renderItem }: { title: string; icon: any; items: any[]; renderItem: (item: any) => React.ReactNode }) {
  if (!items.length) return null;
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        <Icon size={12} /> {title} ({items.length})
      </div>
      <div className="border border-border rounded-lg overflow-hidden">
        {items.slice(0, 8).map((item, i) => (
          <div key={i} className={`px-3 py-2 text-sm flex items-center justify-between ${i < items.length - 1 && i < 7 ? "border-b border-border" : ""}`}>
            {renderItem(item)}
          </div>
        ))}
        {items.length > 8 && (
          <div className="px-3 py-2 text-xs text-muted-foreground bg-muted/30 border-t border-border">
            ...и ещё {items.length - 8}
          </div>
        )}
      </div>
    </div>
  );
}

export function DeleteConfirmModal({ entityType, entityId, entityName, isDeleting, onClose, onDelete }: DeleteConfirmModalProps) {
  const [cascade, setCascade] = useState(false);
  const { data: docs, isLoading: docsLoading } = useLinkedDocuments(entityId ? entityType : null, entityId);

  if (!entityId) return null;

  const orders: any[] = docs?.orders ?? [];
  const supplierOrders: any[] = docs?.supplierOrders ?? [];
  const receipts: any[] = docs?.receipts ?? [];
  const items: any[] = docs?.items ?? [];
  const movements: any[] = docs?.movements ?? [];

  const hasLinkedDocs = orders.length + supplierOrders.length + receipts.length + items.length + movements.length > 0;
  const supportsCascade = CASCADE_SUPPORTED[entityType] && hasLinkedDocs;

  const cascadeLabel: Record<DeleteEntityType, string> = {
    client: "Также удалить все заказы этого клиента",
    supplier: "Также удалить заказы поставщику и приходные накладные",
    product: "", supplier_order: "", receipt: "", writeoff: "",
  };

  async function handleDelete() {
    await onDelete(cascade);
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden border border-border">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
              <Trash2 size={16} className="text-red-600" />
            </div>
            <div>
              <h2 className="text-base font-bold">Удаление {ENTITY_LABELS[entityType]}</h2>
              <p className="text-sm text-muted-foreground truncate max-w-64">{entityName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {docsLoading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
              <Loader2 size={16} className="animate-spin" /> Проверка связанных документов...
            </div>
          ) : (
            <>
              {hasLinkedDocs && (
                <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 dark:bg-amber-950/20 dark:border-amber-800">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-800 dark:text-amber-300">
                    <span className="font-semibold">Внимание!</span> У этой записи есть связанные документы. Они не будут удалены, если не выбрать опцию ниже.
                  </div>
                </div>
              )}

              {!hasLinkedDocs && (
                <div className="text-sm text-muted-foreground">
                  Связанных документов не найдено. Запись будет перемещена в корзину.
                </div>
              )}

              <div className="space-y-3">
                <DocList title="Заказы клиентов" icon={ShoppingCart} items={orders}
                  renderItem={o => (
                    <>
                      <span className="font-mono text-primary font-medium">#{o.number}</span>
                      <span className="text-xs text-muted-foreground">{STATUS_MAP[o.status] || o.status}</span>
                    </>
                  )} />
                <DocList title="Заказы поставщику" icon={ClipboardList} items={supplierOrders}
                  renderItem={o => (
                    <>
                      <span className="font-mono text-primary font-medium">#{o.number}</span>
                      <span className="text-xs text-muted-foreground">{STATUS_MAP[o.status] || o.status}</span>
                    </>
                  )} />
                <DocList title="Приходные накладные" icon={FileText} items={receipts}
                  renderItem={o => (
                    <>
                      <span className="font-mono text-primary font-medium">#{o.number}</span>
                      <span className="text-xs text-muted-foreground">{STATUS_MAP[o.status] || o.status}</span>
                    </>
                  )} />
                <DocList title="Позиции заказа" icon={Package} items={items}
                  renderItem={i => (
                    <>
                      <span className="truncate">{i.nameSnapshot}</span>
                      <span className="text-xs text-muted-foreground ml-2 shrink-0">×{Number(i.quantity)}</span>
                    </>
                  )} />
                <DocList title="Движения склада" icon={ArrowRightLeft} items={movements}
                  renderItem={m => (
                    <>
                      <span className="truncate">{m.productName || `Товар #${m.productId}`}</span>
                      <span className="text-xs text-muted-foreground ml-2 shrink-0">×{Number(m.quantity)}</span>
                    </>
                  )} />
              </div>

              {supportsCascade && (
                <label className="flex items-start gap-3 p-3 border border-border rounded-xl hover:bg-muted/30 cursor-pointer">
                  <input type="checkbox" checked={cascade} onChange={e => setCascade(e.target.checked)}
                    className="mt-0.5 accent-red-600" />
                  <div>
                    <div className="text-sm font-medium text-red-700 dark:text-red-400">{cascadeLabel[entityType]}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">Все связанные документы переместятся в корзину</div>
                  </div>
                </label>
              )}
            </>
          )}
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-border justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted font-medium">
            Отмена
          </button>
          <button onClick={handleDelete} disabled={isDeleting || docsLoading}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 font-medium flex items-center gap-2">
            {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
            {isDeleting ? "Удаление..." : cascade ? "Удалить вместе со связанными" : "Удалить"}
          </button>
        </div>
      </div>
    </div>
  );
}
