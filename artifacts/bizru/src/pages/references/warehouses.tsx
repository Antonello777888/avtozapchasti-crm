import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPut, apiDel } from "@/lib/api";
import { useSetDefaultWarehouse } from "@/lib/api";
import { Plus, Edit2, Warehouse, X, Save, ChevronLeft, Trash2, Star } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

function useWarehouses() {
  return useQuery({ queryKey: ["warehouses-all"], queryFn: () => apiGet("/warehouses", { all: "1" }) });
}
function useOrgs() {
  return useQuery({ queryKey: ["organizations"], queryFn: () => apiGet("/organizations") });
}
function useSaveWarehouse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: any) => d.id
      ? apiPut(`/warehouses/${d.id}`, d)
      : apiPost("/warehouses", d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["warehouses-all"] }); qc.invalidateQueries({ queryKey: ["warehouses"] }); },
  });
}
function useDeleteWarehouse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiDel(`/warehouses/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["warehouses-all"] }); qc.invalidateQueries({ queryKey: ["warehouses"] }); },
  });
}

const empty = () => ({ name: "", address: "", organizationId: "" });

export default function WarehousesPage() {
  const { data: warehouses = [], isLoading } = useWarehouses();
  const { data: orgs = [] } = useOrgs();
  const save = useSaveWarehouse();
  const del = useDeleteWarehouse();
  const setDefault = useSetDefaultWarehouse();
  const { toast } = useToast();
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState<any>(empty());
  const [open, setOpen] = useState(false);

  function openCreate() { setSelected(null); setForm(empty()); setOpen(true); }
  function openEdit(w: any) { setSelected(w); setForm({ name: w.name, address: w.address || "", organizationId: w.organizationId || "" }); setOpen(true); }

  async function handleSave() {
    if (!form.name?.trim()) { toast({ title: "Название обязательно", variant: "destructive" }); return; }
    try {
      await save.mutateAsync(selected ? { ...form, id: selected.id } : form);
      toast({ title: selected ? "Склад обновлён" : "Склад добавлен" });
      setOpen(false);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleDelete(id: number) {
    if (!confirm("Деактивировать склад?")) return;
    try { await del.mutateAsync(id); toast({ title: "Склад деактивирован" }); }
    catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleSetDefault(id: number) {
    try {
      await setDefault.mutateAsync(id);
      toast({ title: "Склад по умолчанию установлен" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  const inp = "w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/references"><button className="p-2 hover:bg-muted rounded-lg"><ChevronLeft size={18} /></button></Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Склады</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Управление складами</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Добавить
        </button>
      </div>

      {(warehouses as any[]).length > 1 && (
        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-4 text-sm text-blue-700 dark:text-blue-300 flex items-start gap-2">
          <Star size={15} className="flex-shrink-0 mt-0.5" />
          <span>Выберите склад по умолчанию — он будет автоматически подставляться при создании новых приходов.</span>
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground">Загрузка...</div>
      ) : (warehouses as any[]).length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Warehouse size={40} className="mx-auto opacity-20 mb-3" />
          <p className="font-medium">Нет складов</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {(warehouses as any[]).map((w: any) => (
            <div key={w.id} className={`border rounded-xl p-5 bg-card relative ${
              !w.isActive ? "opacity-60 border-dashed" : w.isDefault ? "border-primary/50 shadow-md" : "border-border"
            }`}>
              {w.isDefault && (
                <div className="absolute top-3 right-3">
                  <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                    <Star size={10} /> По умолчанию
                  </span>
                </div>
              )}
              <div className="flex items-start mb-3">
                <div className="flex items-center gap-3 flex-1 min-w-0 pr-20">
                  <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-950 flex items-center justify-center flex-shrink-0">
                    <Warehouse size={18} className="text-orange-600 dark:text-orange-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{w.name}</div>
                    {!w.isActive && <span className="text-xs text-muted-foreground">Неактивен</span>}
                    {w.address && <p className="text-xs text-muted-foreground mt-0.5 truncate">{w.address}</p>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {!w.isDefault && w.isActive && (
                  <button
                    onClick={() => handleSetDefault(w.id)}
                    disabled={setDefault.isPending}
                    className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-border hover:bg-primary/10 hover:border-primary/30 hover:text-primary transition-colors disabled:opacity-50">
                    <Star size={11} /> Сделать по умолчанию
                  </button>
                )}
                <button onClick={() => openEdit(w)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg"><Edit2 size={14} /></button>
                {w.isActive && <button onClick={() => handleDelete(w.id)} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg"><Trash2 size={14} /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-lg font-bold">{selected ? "Редактировать склад" : "Новый склад"}</h2>
              <button onClick={() => setOpen(false)} className="p-1.5 hover:bg-muted rounded-lg"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Название *</label>
                <input className={inp} value={form.name} onChange={e => setForm((p: any) => ({ ...p, name: e.target.value }))} placeholder="Основной склад" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Адрес</label>
                <input className={inp} value={form.address} onChange={e => setForm((p: any) => ({ ...p, address: e.target.value }))} placeholder="г. Москва, ул. Складская, 5" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Организация</label>
                <select className={inp} value={form.organizationId} onChange={e => setForm((p: any) => ({ ...p, organizationId: e.target.value }))}>
                  <option value="">Не выбрана</option>
                  {(orgs as any[]).map((o: any) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3">
              <button onClick={() => setOpen(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleSave} disabled={save.isPending}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                <Save size={15} /> {save.isPending ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
