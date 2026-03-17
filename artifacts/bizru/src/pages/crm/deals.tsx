import { useState } from "react";
import { useGetDeals, useCreateDeal, useUpdateDeal, useGetClients } from "@workspace/api-client-react";
import { Plus, MoreHorizontal, DollarSign } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const COLUMNS = [
  { id: "new", title: "Новые", color: "bg-blue-500" },
  { id: "negotiation", title: "Переговоры", color: "bg-amber-500" },
  { id: "won", title: "Выиграны", color: "bg-emerald-500" },
  { id: "lost", title: "Проиграны", color: "bg-red-500" },
];

export default function Deals() {
  const { data: deals, refetch } = useGetDeals();
  const { data: clients } = useGetClients();
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const createMut = useCreateDeal({ onSuccess: () => { refetch(); setIsModalOpen(false); } });
  const updateMut = useUpdateDeal({ onSuccess: () => refetch() });

  const handleStatusChange = (dealId: number, newStatus: any) => {
    updateMut.mutate({ id: dealId, data: { status: newStatus } });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    createMut.mutate({
      data: {
        title: fd.get("title") as string,
        amount: Number(fd.get("amount")),
        clientId: Number(fd.get("clientId")),
        status: "new"
      }
    });
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Сделки</h1>
          <p className="text-muted-foreground mt-1">Воронка продаж (Kanban)</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-medium shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 flex items-center gap-2"
        >
          <Plus size={18} />
          Новая сделка
        </button>
      </div>

      <div className="flex-1 flex gap-6 overflow-x-auto pb-4">
        {COLUMNS.map(col => (
          <div key={col.id} className="min-w-[320px] max-w-[320px] flex flex-col bg-muted/30 rounded-2xl p-4 border border-border">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${col.color}`} />
                <h3 className="font-bold text-foreground">{col.title}</h3>
                <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full font-medium">
                  {deals?.filter(d => d.status === col.id).length || 0}
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto">
              {deals?.filter(d => d.status === col.id).map(deal => (
                <div key={deal.id} className="bg-card p-4 rounded-xl border border-border shadow-sm hover:shadow-md transition-all group cursor-pointer relative">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-semibold text-foreground leading-tight">{deal.title}</h4>
                    <select 
                      className="opacity-0 group-hover:opacity-100 absolute right-2 top-2 bg-background border border-border rounded text-xs p-1"
                      value={deal.status}
                      onChange={(e) => handleStatusChange(deal.id, e.target.value)}
                    >
                      {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{deal.clientName}</p>
                  <div className="flex items-center justify-between pt-3 border-t border-border/50">
                    <div className="font-medium text-primary flex items-center text-sm">
                      <DollarSign size={14} className="mr-0.5" />
                      {deal.amount?.toLocaleString('ru-RU')}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(deal.createdAt), 'd MMM', { locale: ru })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-card w-full max-w-md rounded-2xl shadow-xl border border-border">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-bold">Новая сделка</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Название *</label>
                <input name="title" required className="w-full px-3 py-2 rounded-lg border border-border focus:border-primary outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Сумма</label>
                <input name="amount" type="number" className="w-full px-3 py-2 rounded-lg border border-border focus:border-primary outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Клиент</label>
                <select name="clientId" className="w-full px-3 py-2 rounded-lg border border-border focus:border-primary outline-none">
                  <option value="">Без клиента</option>
                  {clients?.data.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-muted-foreground hover:bg-muted rounded-lg font-medium">Отмена</button>
                <button type="submit" disabled={createMut.isPending} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90">
                  Создать
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
