import { useState } from "react";
import { useUsers, useCreateUser, useUpdateUser, useDeleteUser, useMe } from "@/lib/api";
import { Users, Plus, Pencil, Trash2, X, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const ROLE_LABELS: Record<string, string> = {
  admin: "Администратор",
  manager: "Менеджер",
};

export default function UsersPage() {
  const { data: users, isLoading, refetch } = useUsers();
  const { data: me } = useMe();
  const createMut = useCreateUser();
  const updateMut = useUpdateUser();
  const deleteMut = useDeleteUser();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "manager", salaryPercent: "10" });

  const userList: any[] = Array.isArray(users) ? users : [];

  function openCreate() {
    setEditing(null);
    setForm({ name: "", email: "", password: "", role: "manager", salaryPercent: "10" });
    setShowForm(true);
  }

  function openEdit(u: any) {
    setEditing(u);
    setForm({ name: u.name, email: u.email, password: "", role: u.role, salaryPercent: String(u.salaryPercent ?? 10) });
    setShowForm(true);
  }

  async function handleSave() {
    try {
      if (editing) {
        const payload: any = { name: form.name, email: form.email, role: form.role, salaryPercent: form.salaryPercent };
        if (form.password) payload.password = form.password;
        await updateMut.mutateAsync({ id: editing.id, data: payload });
        toast({ title: "Пользователь обновлён" });
      } else {
        await createMut.mutateAsync({ ...form });
        toast({ title: "Пользователь создан" });
      }
      setShowForm(false);
      refetch();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  const currentUserId = (me as any)?.id;

  async function handleToggle(u: any) {
    if (u.id === currentUserId) {
      toast({ title: "Нельзя деактивировать себя", description: "Выйдите из системы или попросите другого администратора.", variant: "destructive" });
      return;
    }
    try {
      await updateMut.mutateAsync({ id: u.id, data: { isActive: !u.isActive } });
      refetch();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  async function handleDelete(u: any) {
    if (u.id === currentUserId) {
      toast({ title: "Нельзя удалить себя", description: "Вы не можете удалить свою учётную запись.", variant: "destructive" });
      return;
    }
    deleteMut.mutate(u.id, { onSuccess: () => refetch() });
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Пользователи</h1>
          <p className="text-sm text-muted-foreground mt-1">Управление доступом к системе</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90">
          <Plus size={16} /> Добавить
        </button>
      </div>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Имя</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Email</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Роль</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">% зарп.</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Статус</th>
              <th className="w-24 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>}
            {!isLoading && userList.length === 0 && (
              <tr><td colSpan={6} className="text-center py-16">
                <Users size={40} className="mx-auto mb-3 opacity-20 text-muted-foreground" />
                <p className="text-muted-foreground">Пользователей нет</p>
              </td></tr>
            )}
            {userList.map((u: any) => {
              const isSelf = u.id === currentUserId;
              return (
                <tr key={u.id} className={`border-b border-border last:border-0 hover:bg-muted/20 ${isSelf ? "bg-primary/5" : ""}`}>
                  <td className="px-4 py-3 font-medium">
                    {u.name}
                    {isSelf && <span className="ml-2 text-xs text-primary font-normal">(вы)</span>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-secondary text-secondary-foreground">
                      {ROLE_LABELS[u.role] ?? u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">{u.salaryPercent}%</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleToggle(u)}
                      disabled={isSelf}
                      title={isSelf ? "Нельзя деактивировать себя" : undefined}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-opacity ${isSelf ? "opacity-40 cursor-not-allowed" : ""} ${u.isActive ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}
                    >
                      {u.isActive ? <><Check size={10} /> Активен</> : <><X size={10} /> Отключён</>}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 justify-end">
                      <button onClick={() => openEdit(u)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"><Pencil size={14} /></button>
                      <button
                        onClick={() => handleDelete(u)}
                        disabled={isSelf}
                        title={isSelf ? "Нельзя удалить себя" : undefined}
                        className={`p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive ${isSelf ? "opacity-40 cursor-not-allowed pointer-events-none" : ""}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-background rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex justify-between items-center px-6 py-4 border-b border-border">
              <h2 className="text-lg font-bold">{editing ? "Редактировать пользователя" : "Новый пользователь"}</h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-muted"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Имя</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input type="email" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{editing ? "Пароль (оставить пустым — не менять)" : "Пароль"}</label>
                <input type="password" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Роль</label>
                  <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                    <option value="admin">Администратор</option>
                    <option value="manager">Менеджер</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">% зарплата</label>
                  <input type="number" min="0" max="100" step="0.5" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.salaryPercent} onChange={e => setForm(f => ({ ...f, salaryPercent: e.target.value }))} />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-border">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted">Отмена</button>
              <button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending} className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {editing ? "Сохранить" : "Создать"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
