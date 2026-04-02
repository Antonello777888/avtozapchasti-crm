import { useState } from "react";
import { useSuppliers, useCreateSupplier, useUpdateSupplier, useDeleteSupplier, useMe } from "@/lib/api";
import { Plus, Search, Phone, Mail, Edit2, Trash2, Truck, Globe, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";

export default function SuppliersPage() {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<"none" | "create" | "edit">("none");
  const [editSupplier, setEditSupplier] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [requestDeleteTarget, setRequestDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [form, setForm] = useState({ name: "", contactPerson: "", phone: "", email: "", website: "", inn: "", address: "", terms: "", deliveryDays: "" });
  const { toast } = useToast();

  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useSuppliers({ search: search || undefined });
  const createMut = useCreateSupplier();
  const updateMut = useUpdateSupplier();
  const deleteMut = useDeleteSupplier();

  const suppliers = data?.data ?? [];
  const total = data?.total ?? 0;

  function openCreate() { setForm({ name: "", contactPerson: "", phone: "", email: "", website: "", inn: "", address: "", terms: "", deliveryDays: "" }); setModal("create"); }
  function openEdit(s: any) { setEditSupplier(s); setForm({ name: s.name, contactPerson: s.contactPerson || "", phone: s.phone || "", email: s.email || "", website: s.website || "", inn: s.inn || "", address: s.address || "", terms: s.terms || "", deliveryDays: String(s.deliveryDays || "") }); setModal("edit"); }

  async function handleSubmit() {
    try {
      const data = { ...form, deliveryDays: form.deliveryDays ? parseInt(form.deliveryDays) : null };
      if (modal === "create") { await createMut.mutateAsync(data); toast({ title: "Поставщик добавлен" }); }
      else { await updateMut.mutateAsync({ id: editSupplier.id, data }); toast({ title: "Поставщик обновлён" }); }
      refetch(); setModal("none");
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleConfirmDelete(cascade: boolean) {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync({ id: deleteTarget.id, cascade });
      refetch();
      toast({ title: "Поставщик удалён" });
      setDeleteTarget(null);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Поставщики</h1>
          <p className="text-sm text-muted-foreground mt-1">Всего: {total}</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Добавить
        </button>
      </div>

      <div className="relative max-w-xs">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background" placeholder="Поиск..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Загрузка...</div>
      ) : suppliers.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground"><Truck size={40} className="mx-auto opacity-20 mb-3" /><p>Поставщиков нет</p></div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Название</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Контакт</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Телефон</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Email</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Условия</th>
                <th className="text-center px-4 py-3 font-semibold text-muted-foreground">Дней</th>
                <th className="w-20 px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s: any) => (
                <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{s.contactPerson || "—"}</td>
                  <td className="px-4 py-3"><span className="flex items-center gap-1.5 text-sm"><Phone size={12} />{s.phone || "—"}</span></td>
                  <td className="px-4 py-3"><span className="flex items-center gap-1.5 text-sm"><Mail size={12} />{s.email || "—"}</span></td>
                  <td className="px-4 py-3 text-muted-foreground text-xs max-w-32 truncate" title={s.terms}>{s.terms || "—"}</td>
                  <td className="px-4 py-3 text-center">{s.deliveryDays || "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5 justify-end">
                      <button onClick={() => openEdit(s)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg"><Edit2 size={14} /></button>
                      {isAdmin
                        ? <button onClick={() => setDeleteTarget({ id: s.id, name: s.name })} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg" title="Удалить"><Trash2 size={14} /></button>
                        : <button onClick={() => setRequestDeleteTarget({ id: s.id, name: s.name })} className="p-1.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 rounded-lg" title="Запросить удаление"><Send size={14} /></button>
                      }
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal !== "none" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border"><h2 className="text-lg font-bold">{modal === "create" ? "Новый поставщик" : "Редактировать"}</h2></div>
            <div className="p-6 space-y-4">
              {[
                { key: "name", label: "Название *", placeholder: "ООО Запчасти Опт" },
                { key: "contactPerson", label: "Контактное лицо", placeholder: "Иванов Иван" },
                { key: "phone", label: "Телефон", placeholder: "+7 (xxx) xxx-xx-xx" },
                { key: "email", label: "Email", placeholder: "info@supplier.ru" },
                { key: "website", label: "Сайт", placeholder: "https://supplier.ru" },
                { key: "inn", label: "ИНН", placeholder: "7712345678" },
                { key: "address", label: "Адрес", placeholder: "г. Москва, ул. ..." },
                { key: "terms", label: "Условия оплаты", placeholder: "Отсрочка 14 дней" },
                { key: "deliveryDays", label: "Срок доставки (дней)", placeholder: "3" },
              ].map(f => (
                <div key={f.key}>
                  <label className="block text-sm font-medium mb-1">{f.label}</label>
                  <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                    value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} placeholder={f.placeholder} />
                </div>
              ))}
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3">
              <button onClick={() => setModal("none")} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleSubmit} disabled={!form.name || createMut.isPending || updateMut.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                {createMut.isPending || updateMut.isPending ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </div>
        </div>
      )}
      {deleteTarget && isAdmin && (
        <DeleteConfirmModal
          entityType="supplier"
          entityId={deleteTarget.id}
          entityName={deleteTarget.name}
          isDeleting={deleteMut.isPending}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleConfirmDelete}
        />
      )}
      {requestDeleteTarget && (
        <RequestDeleteModal
          entityType="supplier"
          entityId={requestDeleteTarget.id}
          entityDescription={`Поставщик: ${requestDeleteTarget.name}`}
          onClose={() => setRequestDeleteTarget(null)}
        />
      )}
    </div>
  );
}
