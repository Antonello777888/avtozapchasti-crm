import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPut, apiDel } from "@/lib/api";
import { Plus, Edit2, Scale, X, Save, ChevronLeft, Trash2, Star } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

function useUnits() {
  return useQuery({ queryKey: ["units"], queryFn: () => apiGet("/units") });
}
function useSaveUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: any) => d.id
      ? apiPut(`/units/${d.id}`, d)
      : apiPost("/units", d),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["units"] }),
  });
}
function useDeleteUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiDel(`/units/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["units"] }),
  });
}
function useSetDefaultUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiPost(`/units/${id}/set-default`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["units"] }),
  });
}

export default function UnitsPage() {
  const { data: units = [], isLoading } = useUnits();
  const save = useSaveUnit();
  const del = useDeleteUnit();
  const setDefault = useSetDefaultUnit();
  const { toast } = useToast();
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ name: "", shortName: "", isDefault: false });
  const [open, setOpen] = useState(false);

  function openCreate() { setSelected(null); setForm({ name: "", shortName: "", isDefault: false }); setOpen(true); }
  function openEdit(u: any) { setSelected(u); setForm({ name: u.name, shortName: u.shortName, isDefault: u.isDefault }); setOpen(true); }

  async function handleSave() {
    if (!form.name?.trim() || !form.shortName?.trim()) {
      toast({ title: "Заполните все поля", variant: "destructive" });
      return;
    }
    try {
      await save.mutateAsync(selected ? { ...form, id: selected.id } : form);
      toast({ title: selected ? "Единица обновлена" : "Единица добавлена" });
      setOpen(false);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleDelete(id: number) {
    if (!confirm("Удалить единицу измерения?")) return;
    try { await del.mutateAsync(id); toast({ title: "Единица удалена" }); }
    catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleSetDefault(id: number) {
    try {
      await setDefault.mutateAsync(id);
      toast({ title: "Единица по умолчанию обновлена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  const inp = "w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/references"><button className="p-2 hover:bg-muted rounded-lg"><ChevronLeft size={18} /></button></Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Единицы измерения</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Нажмите <Star size={12} className="inline" /> чтобы сделать единицу выбором по умолчанию</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Добавить
        </button>
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground">Загрузка...</div>
      ) : (units as any[]).length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Scale size={36} className="mx-auto opacity-20 mb-3" />
          <p>Нет единиц измерения</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/40">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Название</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Сокращение</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">По умолчанию</th>
                <th className="w-24"></th>
              </tr>
            </thead>
            <tbody>
              {(units as any[]).map((u: any) => (
                <tr key={u.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">{u.name}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 bg-primary/10 text-primary rounded font-mono text-xs">{u.shortName}</span>
                  </td>
                  <td className="px-4 py-3">
                    {u.isDefault ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">
                        <Star size={10} className="fill-amber-500 text-amber-500" /> По умолчанию
                      </span>
                    ) : (
                      <button
                        onClick={() => handleSetDefault(u.id)}
                        disabled={setDefault.isPending}
                        className="text-xs text-muted-foreground hover:text-amber-600 flex items-center gap-1 transition-colors"
                        title="Сделать по умолчанию"
                      >
                        <Star size={12} /> Сделать по умолчанию
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 justify-end">
                      <button onClick={() => openEdit(u)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg"><Edit2 size={13} /></button>
                      <button onClick={() => handleDelete(u.id)} disabled={u.isDefault} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed" title={u.isDefault ? "Нельзя удалить единицу по умолчанию" : "Удалить"}><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-lg font-bold">{selected ? "Редактировать единицу" : "Новая единица"}</h2>
              <button onClick={() => setOpen(false)} className="p-1.5 hover:bg-muted rounded-lg"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Полное название *</label>
                <input className={inp} value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Штука" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Сокращение *</label>
                <input className={inp} value={form.shortName} onChange={e => setForm(p => ({ ...p, shortName: e.target.value }))} placeholder="шт" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={e => setForm(p => ({ ...p, isDefault: e.target.checked }))}
                  className="w-4 h-4 rounded border-border accent-primary"
                />
                <span className="text-sm font-medium">Единица по умолчанию</span>
                <Star size={14} className={form.isDefault ? "text-amber-500 fill-amber-500" : "text-muted-foreground"} />
              </label>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3">
              <button onClick={() => setOpen(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleSave} disabled={save.isPending}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                <Save size={15} /> {save.isPending ? "..." : "Сохранить"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
