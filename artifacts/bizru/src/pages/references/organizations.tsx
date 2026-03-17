import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { Plus, Edit2, Building2, X, Save, ChevronLeft } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

function useOrgs() {
  return useQuery({ queryKey: ["organizations"], queryFn: () => apiGet("/organizations") });
}
function useSaveOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: any) => d.id
      ? apiPut(`/organizations/${d.id}`, d)
      : apiPost("/organizations", d),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["organizations"] }),
  });
}

const empty = () => ({ name: "", inn: "", kpp: "", ogrn: "", address: "", phone: "", email: "", director: "", bankName: "", bik: "", checkingAccount: "", corrAccount: "", logoUrl: "", contractTemplate: "" });

export default function OrganizationsPage() {
  const { data: orgs = [], isLoading } = useOrgs();
  const save = useSaveOrg();
  const { toast } = useToast();
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState<any>(empty());
  const [open, setOpen] = useState(false);

  function openCreate() { setSelected(null); setForm(empty()); setOpen(true); }
  function openEdit(o: any) { setSelected(o); setForm({ ...o }); setOpen(true); }
  function setF(k: string, v: string) { setForm((p: any) => ({ ...p, [k]: v })); }

  async function handleSave() {
    if (!form.name?.trim()) toast({ title: "Название обязательно", variant: "destructive" }); return;
    try {
      await save.mutateAsync(selected ? { ...form, id: selected.id } : form);
      toast({ title: selected ? "Организация обновлена" : "Организация добавлена" });
      setOpen(false);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  const f = (k: string) => ({ value: form[k] ?? "", onChange: (e: any) => setF(k, e.target.value) });
  const inp = "w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/references"><button className="p-2 hover:bg-muted rounded-lg"><ChevronLeft size={18} /></button></Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Организации</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Реквизиты ваших организаций</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Добавить
        </button>
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground">Загрузка...</div>
      ) : (orgs as any[]).length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Building2 size={40} className="mx-auto opacity-20 mb-3" />
          <p className="font-medium">Нет организаций</p>
          <p className="text-sm mt-1">Добавьте организацию для работы системы</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(orgs as any[]).map((o: any) => (
            <div key={o.id} className="border border-border rounded-xl p-5 bg-card">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                    <Building2 size={18} className="text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <div className="font-semibold">{o.name}</div>
                    {o.inn && <div className="text-xs text-muted-foreground">ИНН: {o.inn}</div>}
                  </div>
                </div>
                <button onClick={() => openEdit(o)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg">
                  <Edit2 size={14} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {o.director && <span>Директор: {o.director}</span>}
                {o.phone && <span>Тел: {o.phone}</span>}
                {o.address && <span className="col-span-2">Адрес: {o.address}</span>}
                {o.bankName && <span className="col-span-2">Банк: {o.bankName}</span>}
                {o.checkingAccount && <span className="col-span-2">р/с: {o.checkingAccount}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-background z-10">
              <h2 className="text-lg font-bold">{selected ? "Редактировать организацию" : "Новая организация"}</h2>
              <button onClick={() => setOpen(false)} className="p-1.5 hover:bg-muted rounded-lg"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Название *</label>
                  <input className={inp} {...f("name")} placeholder="ООО «АвтоПлюс»" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="block text-xs font-medium mb-1">ИНН</label><input className={inp} {...f("inn")} placeholder="7700000000" /></div>
                <div><label className="block text-xs font-medium mb-1">КПП</label><input className={inp} {...f("kpp")} placeholder="770001001" /></div>
                <div><label className="block text-xs font-medium mb-1">ОГРН</label><input className={inp} {...f("ogrn")} placeholder="1027700000000" /></div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Адрес</label>
                <input className={inp} {...f("address")} placeholder="г. Москва, ул. Автомобильная, 1" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium mb-1">Телефон</label><input className={inp} {...f("phone")} placeholder="+7 (495) 000-00-00" /></div>
                <div><label className="block text-xs font-medium mb-1">Email</label><input className={inp} {...f("email")} placeholder="info@company.ru" /></div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Директор</label>
                <input className={inp} {...f("director")} placeholder="Иванов Иван Иванович" />
              </div>
              <div className="pt-2 border-t border-border">
                <h3 className="text-sm font-semibold mb-3">Банковские реквизиты</h3>
                <div className="space-y-3">
                  <div><label className="block text-xs font-medium mb-1">Название банка</label><input className={inp} {...f("bankName")} placeholder="ПАО Сбербанк" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-xs font-medium mb-1">БИК</label><input className={inp} {...f("bik")} placeholder="044525225" /></div>
                    <div><label className="block text-xs font-medium mb-1">Кор. счёт</label><input className={inp} {...f("corrAccount")} placeholder="30101810400000000225" /></div>
                  </div>
                  <div><label className="block text-xs font-medium mb-1">Расчётный счёт</label><input className={inp} {...f("checkingAccount")} placeholder="40702810938000000000" /></div>
                </div>
              </div>
              <div className="pt-2 border-t border-border">
                <h3 className="text-sm font-semibold mb-3">Печатные формы</h3>
                <div>
                  <label className="block text-xs font-medium mb-1">Шаблон текста договора / условий</label>
                  <textarea className={inp + " resize-none"} rows={4} {...f("contractTemplate")} placeholder="Текст условий, который будет печататься в заказах..." />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3 sticky bottom-0 bg-background">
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
