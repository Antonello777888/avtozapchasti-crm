import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { Save, Building2, Percent } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUsers, useUpdateUser } from "@/lib/api";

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

const inp = "w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30";

export default function SettingsPage() {
  const { data: orgs = [] } = useOrgs();
  const save = useSaveOrg();
  const { toast } = useToast();
  const [form, setForm] = useState<any>({});
  const [orgId, setOrgId] = useState<number | null>(null);

  const { data: usersData } = useUsers();
  const updateUser = useUpdateUser();
  const users = Array.isArray(usersData) ? usersData : [];
  const [salaryForms, setSalaryForms] = useState<Record<number, string>>({});

  useEffect(() => {
    const list = orgs as any[];
    if (list.length > 0 && !orgId) {
      setOrgId(list[0].id);
      setForm({ ...list[0] });
    }
  }, [orgs]);

  useEffect(() => {
    const init: Record<number, string> = {};
    users.forEach((u: any) => { init[u.id] = String(u.salaryPercent ?? 0); });
    setSalaryForms(init);
  }, [usersData]);

  function setF(k: string, v: string) { setForm((p: any) => ({ ...p, [k]: v })); }

  async function handleSaveOrg() {
    if (!form.name?.trim()) toast({ title: "Название обязательно", variant: "destructive" }); return;
    try {
      await save.mutateAsync(form);
      toast({ title: "Настройки сохранены" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleSaveSalary(userId: number) {
    try {
      await updateUser.mutateAsync({ id: userId, data: { salaryPercent: parseFloat(salaryForms[userId] || "0") } });
      toast({ title: "Процент сохранён" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Настройки</h1>
        <p className="text-sm text-muted-foreground mt-1">Реквизиты организации и параметры системы</p>
      </div>

      {/* Organization settings */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <Building2 size={20} className="text-primary" />
          <h2 className="text-base font-semibold">Организация</h2>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Название *</label>
          <input className={inp} value={form.name ?? ""} onChange={e => setF("name", e.target.value)} placeholder="ООО «АвтоПлюс»" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div><label className="block text-xs font-medium mb-1">ИНН</label><input className={inp} value={form.inn ?? ""} onChange={e => setF("inn", e.target.value)} placeholder="7700000000" /></div>
          <div><label className="block text-xs font-medium mb-1">КПП</label><input className={inp} value={form.kpp ?? ""} onChange={e => setF("kpp", e.target.value)} placeholder="770001001" /></div>
          <div><label className="block text-xs font-medium mb-1">ОГРН</label><input className={inp} value={form.ogrn ?? ""} onChange={e => setF("ogrn", e.target.value)} placeholder="1027700000000" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Юридический адрес</label>
          <input className={inp} value={form.address ?? ""} onChange={e => setF("address", e.target.value)} placeholder="г. Москва, ул. Автомобильная, 1" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="block text-xs font-medium mb-1">Телефон</label><input className={inp} value={form.phone ?? ""} onChange={e => setF("phone", e.target.value)} placeholder="+7 (495) 000-00-00" /></div>
          <div><label className="block text-xs font-medium mb-1">Email</label><input className={inp} value={form.email ?? ""} onChange={e => setF("email", e.target.value)} placeholder="info@company.ru" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Директор</label>
          <input className={inp} value={form.director ?? ""} onChange={e => setF("director", e.target.value)} placeholder="Иванов Иван Иванович" />
        </div>

        <div className="pt-3 border-t border-border">
          <h3 className="text-sm font-semibold mb-3">Банковские реквизиты</h3>
          <div className="space-y-3">
            <div><label className="block text-xs font-medium mb-1">Банк</label><input className={inp} value={form.bankName ?? ""} onChange={e => setF("bankName", e.target.value)} placeholder="ПАО Сбербанк" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-xs font-medium mb-1">БИК</label><input className={inp} value={form.bik ?? ""} onChange={e => setF("bik", e.target.value)} placeholder="044525225" /></div>
              <div><label className="block text-xs font-medium mb-1">Кор. счёт</label><input className={inp} value={form.corrAccount ?? ""} onChange={e => setF("corrAccount", e.target.value)} placeholder="30101810400000000225" /></div>
            </div>
            <div><label className="block text-xs font-medium mb-1">Расчётный счёт</label><input className={inp} value={form.checkingAccount ?? ""} onChange={e => setF("checkingAccount", e.target.value)} placeholder="40702810938000000000" /></div>
          </div>
        </div>

        <div className="pt-3 border-t border-border">
          <h3 className="text-sm font-semibold mb-3">Печатные формы</h3>
          <div>
            <label className="block text-xs font-medium mb-1">Текст договора / условий (печатается в заказах)</label>
            <textarea className={inp + " resize-none"} rows={5} value={form.contractTemplate ?? ""} onChange={e => setF("contractTemplate", e.target.value)}
              placeholder="Настоящий документ является договором-квитанцией на оказание услуг..." />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button onClick={handleSaveOrg} disabled={save.isPending}
            className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 text-sm font-medium disabled:opacity-50">
            <Save size={15} /> {save.isPending ? "Сохранение..." : "Сохранить настройки"}
          </button>
        </div>
      </div>

      {/* Manager salaries */}
      {users.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <Percent size={20} className="text-primary" />
            <h2 className="text-base font-semibold">Проценты менеджеров</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">Процент от чистой прибыли заказа, который начисляется менеджеру как зарплата</p>
          <div className="space-y-3">
            {users.map((u: any) => (
              <div key={u.id} className="flex items-center gap-4 p-3 bg-muted/30 rounded-lg">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                  {u.name?.charAt(0)}
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium">{u.name}</div>
                  <div className="text-xs text-muted-foreground">{u.role === "admin" ? "Администратор" : "Менеджер"}</div>
                </div>
                <div className="flex items-center gap-2">
                  <input type="number" min="0" max="100" step="0.5"
                    className="w-20 border border-border rounded-lg px-3 py-1.5 text-sm bg-background text-center"
                    value={salaryForms[u.id] ?? "0"}
                    onChange={e => setSalaryForms(p => ({ ...p, [u.id]: e.target.value }))} />
                  <span className="text-sm text-muted-foreground">%</span>
                  <button onClick={() => handleSaveSalary(u.id)} disabled={updateUser.isPending}
                    className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90 disabled:opacity-50">
                    Сохранить
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
