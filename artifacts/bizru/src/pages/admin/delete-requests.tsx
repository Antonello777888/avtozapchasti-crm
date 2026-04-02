import { useState } from "react";
import { CheckCircle2, XCircle, Clock, Trash2, ChevronDown, ChevronUp, Loader2, X } from "lucide-react";
import { useDeleteRequests, useApproveDeleteRequest, useRejectDeleteRequest } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

const STATUS_LABEL: Record<string, string> = { pending: "Ожидает", approved: "Одобрено", rejected: "Отклонено" };
const STATUS_COLOR: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
  approved: "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400",
  rejected: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
};
const ENTITY_LABEL: Record<string, string> = {
  order: "Заказ клиента", client: "Клиент", supplier: "Поставщик",
  product: "Товар", receipt: "Приходная накладная", writeoff: "Списание",
  supplier_order: "Заказ поставщику", account: "Счёт", payment: "Транзакция",
};

function fmt(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("ru", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

interface ReviewModalProps {
  request: any;
  action: "approve" | "reject";
  onClose: () => void;
}

function ReviewModal({ request, action, onClose }: ReviewModalProps) {
  const [note, setNote] = useState("");
  const approve = useApproveDeleteRequest();
  const reject = useRejectDeleteRequest();
  const { toast } = useToast();
  const mut = action === "approve" ? approve : reject;

  async function handle() {
    try {
      await mut.mutateAsync({ id: request.id, note: note.trim() || undefined });
      toast({
        title: action === "approve" ? "Запрос одобрен" : "Запрос отклонён",
        description: action === "approve"
          ? `Запись "${request.entityDescription || request.entityId}" удалена`
          : `Запрос на удаление "${request.entityDescription || request.entityId}" отклонён`,
      });
      onClose();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  const isApprove = action === "approve";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md border border-border">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center ${isApprove ? "bg-green-100" : "bg-red-100"}`}>
              {isApprove ? <CheckCircle2 size={16} className="text-green-600" /> : <XCircle size={16} className="text-red-600" />}
            </div>
            <h2 className="text-base font-bold">{isApprove ? "Одобрить удаление" : "Отклонить запрос"}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><X size={16} /></button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className="bg-muted/40 rounded-xl p-4 space-y-1.5 text-sm">
            <div><span className="text-muted-foreground">Тип:</span> <span className="font-medium">{ENTITY_LABEL[request.entityType] || request.entityType}</span></div>
            <div><span className="text-muted-foreground">Объект:</span> <span className="font-medium">{request.entityDescription || `ID ${request.entityId}`}</span></div>
            {request.reason && <div><span className="text-muted-foreground">Причина менеджера:</span> <span>{request.reason}</span></div>}
          </div>
          {isApprove && (
            <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3 border border-red-200 dark:bg-red-950/20 dark:border-red-900 dark:text-red-400">
              Запись будет удалена безвозвратно из системы (перемещена в корзину). Это действие нельзя отменить.
            </p>
          )}
          <div>
            <label className="block text-sm font-medium mb-1.5">Комментарий <span className="text-muted-foreground font-normal">(необязательно)</span></label>
            <textarea
              className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
              rows={2}
              placeholder="Добавьте комментарий к решению..."
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-border justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted font-medium">Отмена</button>
          <button
            onClick={handle}
            disabled={mut.isPending}
            className={`px-4 py-2 text-sm text-white rounded-lg disabled:opacity-50 font-medium flex items-center gap-2 ${isApprove ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
          >
            {mut.isPending ? <Loader2 size={14} className="animate-spin" /> : isApprove ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
            {mut.isPending ? "Обработка..." : isApprove ? "Одобрить и удалить" : "Отклонить"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DeleteRequestsPage() {
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [reviewModal, setReviewModal] = useState<{ request: any; action: "approve" | "reject" } | null>(null);

  const { data: requests = [], isLoading } = useDeleteRequests(statusFilter ? { status: statusFilter } : undefined);

  const tabs = [
    { key: "pending", label: "Ожидают", icon: Clock },
    { key: "approved", label: "Одобрены", icon: CheckCircle2 },
    { key: "rejected", label: "Отклонены", icon: XCircle },
    { key: "", label: "Все", icon: Trash2 },
  ];

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Запросы на удаление</h1>
        <p className="text-muted-foreground mt-1 text-sm">Менеджеры не могут удалять данные напрямую — только запрашивать удаление. Здесь вы можете одобрить или отклонить каждый запрос.</p>
      </div>

      <div className="flex gap-2 mb-6 border-b border-border">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${statusFilter === tab.key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
          <Loader2 size={20} className="animate-spin" /> Загрузка...
        </div>
      ) : requests.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Trash2 size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Запросов нет</p>
          <p className="text-sm mt-1">Когда менеджеры отправят запросы на удаление, они появятся здесь</p>
        </div>
      ) : (
        <div className="space-y-3">
          {(requests as any[]).map(req => (
            <div key={req.id} className="border border-border rounded-xl bg-card overflow-hidden">
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold">{ENTITY_LABEL[req.entityType] || req.entityType}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[req.status]}`}>
                      {STATUS_LABEL[req.status]}
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground mt-0.5 truncate">{req.entityDescription || `ID ${req.entityId}`}</div>
                  <div className="text-xs text-muted-foreground mt-1">{fmt(req.requestedAt)}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {req.status === "pending" && (
                    <>
                      <button
                        onClick={() => setReviewModal({ request: req, action: "approve" })}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-green-600 text-white rounded-lg hover:bg-green-700"
                      >
                        <CheckCircle2 size={12} /> Одобрить
                      </button>
                      <button
                        onClick={() => setReviewModal({ request: req, action: "reject" })}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-red-100 text-red-700 rounded-lg hover:bg-red-200 dark:bg-red-950/30 dark:text-red-400"
                      >
                        <XCircle size={12} /> Отклонить
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setExpanded(expanded === req.id ? null : req.id)}
                    className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
                  >
                    {expanded === req.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>
              </div>

              {expanded === req.id && (
                <div className="px-5 pb-4 border-t border-border pt-4 space-y-2 text-sm">
                  <div className="grid grid-cols-2 gap-4">
                    <div><span className="text-muted-foreground">ID запроса:</span> <span className="font-mono">#{req.id}</span></div>
                    <div><span className="text-muted-foreground">ID объекта:</span> <span className="font-mono">#{req.entityId}</span></div>
                    {req.reason && <div className="col-span-2"><span className="text-muted-foreground">Причина:</span> <span>{req.reason}</span></div>}
                    {req.reviewNote && <div className="col-span-2"><span className="text-muted-foreground">Комментарий администратора:</span> <span>{req.reviewNote}</span></div>}
                    {req.reviewedAt && <div><span className="text-muted-foreground">Обработан:</span> <span>{fmt(req.reviewedAt)}</span></div>}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {reviewModal && (
        <ReviewModal
          request={reviewModal.request}
          action={reviewModal.action}
          onClose={() => setReviewModal(null)}
        />
      )}
    </div>
  );
}
