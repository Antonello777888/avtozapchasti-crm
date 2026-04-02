import { useState } from "react";
import { X, Send, AlertTriangle } from "lucide-react";
import { useCreateDeleteRequest } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

interface RequestDeleteModalProps {
  entityType: string;
  entityId: number;
  entityDescription: string;
  onClose: () => void;
  onSuccess?: () => void;
}

const ENTITY_LABELS: Record<string, string> = {
  order: "заказ", client: "клиента", supplier: "поставщика",
  product: "товар", receipt: "приходную накладную", writeoff: "списание",
  supplier_order: "заказ поставщику", account: "счёт", payment: "транзакцию",
};

export function RequestDeleteModal({ entityType, entityId, entityDescription, onClose, onSuccess }: RequestDeleteModalProps) {
  const [reason, setReason] = useState("");
  const createRequest = useCreateDeleteRequest();
  const { toast } = useToast();

  async function handleSubmit() {
    try {
      await createRequest.mutateAsync({ entityType, entityId, entityDescription, reason: reason.trim() || undefined });
      toast({ title: "Запрос отправлен", description: "Администратор рассмотрит ваш запрос на удаление" });
      onSuccess?.();
      onClose();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md border border-border">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center">
              <Send size={16} className="text-amber-600" />
            </div>
            <div>
              <h2 className="text-base font-bold">Запрос на удаление</h2>
              <p className="text-sm text-muted-foreground truncate max-w-56">{entityDescription}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X size={16} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 dark:bg-amber-950/20 dark:border-amber-800">
            <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <p className="text-sm text-amber-800 dark:text-amber-300">
              У вас нет прав на удаление. Вы можете отправить запрос администратору — он рассмотрит его и примет решение.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">
              Причина удаления <span className="text-muted-foreground font-normal">(необязательно)</span>
            </label>
            <textarea
              className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
              rows={3}
              placeholder="Укажите причину удаления..."
              value={reason}
              onChange={e => setReason(e.target.value)}
            />
          </div>
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-border justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted font-medium">
            Отмена
          </button>
          <button
            onClick={handleSubmit}
            disabled={createRequest.isPending}
            className="px-4 py-2 text-sm bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 font-medium flex items-center gap-2"
          >
            <Send size={14} />
            {createRequest.isPending ? "Отправка..." : `Отправить запрос на удаление ${ENTITY_LABELS[entityType] || ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}
