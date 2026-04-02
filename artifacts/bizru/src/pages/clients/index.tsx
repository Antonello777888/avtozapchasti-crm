import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { useClients, useCreateClient, useUpdateClient, useDeleteClient, useMe, useBulkDeleteClients, downloadClientTemplate, exportClients, importClients } from "@/lib/api";
import { Plus, Search, Phone, Car, Edit2, Trash2, User, Building2, AlertTriangle, Lock, ChevronRight, Mail, Download, Upload, FileDown, CheckSquare, Square, X, ArrowUpDown, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";
import PhoneInput from "@/components/PhoneInput";

const TYPE_LABEL: Record<string, string> = { retail: "Розница", wholesale: "Опт", online: "Интернет" };
const TYPE_COLOR: Record<string, string> = { retail: "bg-gray-100 text-gray-600", wholesale: "bg-blue-100 text-blue-700", online: "bg-purple-100 text-purple-700" };

export default function ClientsPage() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [page] = useState(1);
  const [modal, setModal] = useState<"none" | "create" | "edit">("none");
  const [editClient, setEditClient] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [requestDeleteClientTarget, setRequestDeleteClientTarget] = useState<{ id: number; name: string } | null>(null);
  const [form, setForm] = useState({ name: "", type: "retail", comment: "", noOrder: false, prepaymentOnly: false, phones: [{ phone: "", label: "Основной" }], emails: [] as any[] });
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useClients({ search: search || undefined, type: type || undefined, page });
  const createMut = useCreateClient();
  const updateMut = useUpdateClient();
  const deleteMut = useDeleteClient();
  const bulkDeleteMut = useBulkDeleteClients();

  const clientsRaw = data?.data ?? [];
  const total = data?.total ?? 0;

  const clients = [...clientsRaw].sort((a: any, b: any) => {
    switch (sortBy) {
      case "name_asc": return a.name.localeCompare(b.name, "ru");
      case "name_desc": return b.name.localeCompare(a.name, "ru");
      case "type_asc": return (a.type || "").localeCompare(b.type || "", "ru");
      case "type_desc": return (b.type || "").localeCompare(a.type || "", "ru");
      default: return 0;
    }
  });

  const allSelected = clients.length > 0 && clients.every((c: any) => selected.has(c.id));
  const someSelected = selected.size > 0;

  function toggleSelect(id: number) {
    setSelected(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }
  function toggleAll() {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(clients.map((c: any) => c.id)));
  }
  function clearSelection() { setSelected(new Set()); }

  function openCreate() { setForm({ name: "", type: "retail", comment: "", noOrder: false, prepaymentOnly: false, phones: [{ phone: "", label: "Основной" }], emails: [] }); setModal("create"); }
  function openEdit(c: any) {
    setEditClient(c);
    setForm({ name: c.name, type: c.type, comment: c.comment || "", noOrder: c.noOrder, prepaymentOnly: c.prepaymentOnly, phones: c.phones?.length ? c.phones : [{ phone: "", label: "Основной" }], emails: c.emails || [] });
    setModal("edit");
  }

  async function handleSubmit() {
    try {
      if (modal === "create") {
        await createMut.mutateAsync({ ...form, phones: form.phones.filter(p => p.phone), emails: form.emails.filter(e => e.email) });
        toast({ title: "Клиент добавлен" });
      } else {
        await updateMut.mutateAsync({ id: editClient.id, data: { ...form, phones: form.phones.filter(p => p.phone), emails: form.emails.filter(e => e.email) } });
        toast({ title: "Клиент обновлён" });
      }
      refetch();
      setModal("none");
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleConfirmDelete(cascade: boolean) {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync({ id: deleteTarget.id, cascade });
      refetch();
      toast({ title: "Клиент удалён" });
      setDeleteTarget(null);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleBulkDelete() {
    try {
      const ids = Array.from(selected);
      await bulkDeleteMut.mutateAsync(ids);
      toast({ title: `Удалено клиентов: ${ids.length}` });
      setSelected(new Set());
      setBulkDeleteConfirm(false);
      refetch();
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleExport() {
    setExporting(true);
    try { await exportClients(); toast({ title: "Экспорт выполнен" }); }
    catch (e: any) { toast({ title: "Ошибка экспорта", description: e.message, variant: "destructive" }); }
    finally { setExporting(false); }
  }

  async function handleTemplate() {
    try { await downloadClientTemplate(); }
    catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const result = await importClients(file);
      toast({ title: `Импортировано: ${result.created} клиентов${result.skipped ? `, пропущено: ${result.skipped}` : ""}` });
      refetch();
    } catch (e: any) { toast({ title: "Ошибка импорта", description: e.message, variant: "destructive" }); }
    finally { setImporting(false); if (fileInputRef.current) fileInputRef.current.value = ""; }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Клиенты</h1>
          <p className="text-sm text-muted-foreground mt-1">Всего: {total}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleTemplate} title="Скачать шаблон" className="flex items-center gap-1.5 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted text-muted-foreground">
            <FileDown size={15} /> Шаблон
          </button>
          <button onClick={() => fileInputRef.current?.click()} disabled={importing} className="flex items-center gap-1.5 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted text-muted-foreground disabled:opacity-50">
            <Upload size={15} /> {importing ? "Импорт..." : "Импорт"}
          </button>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleImport} />
          <button onClick={handleExport} disabled={exporting} className="flex items-center gap-1.5 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted text-muted-foreground disabled:opacity-50">
            <Download size={15} /> {exporting ? "..." : "Экспорт"}
          </button>
          <button onClick={openCreate} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
            <Plus size={16} /> Новый клиент
          </button>
        </div>
      </div>

      {/* Filters + select all */}
      <div className="flex gap-3 items-center">
        <button onClick={toggleAll} title={allSelected ? "Снять выбор" : "Выбрать всех"} className="p-2 rounded-lg border border-border hover:bg-muted text-muted-foreground">
          {allSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
        </button>
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Поиск клиента..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="px-3 py-2 text-sm border border-border rounded-lg bg-background"
          value={type} onChange={e => setType(e.target.value)}>
          <option value="">Все типы</option>
          <option value="retail">Розница</option>
          <option value="wholesale">Опт</option>
          <option value="online">Интернет</option>
        </select>
        <div className="flex items-center gap-1.5">
          <ArrowUpDown size={14} className="text-muted-foreground" />
          <select className="px-3 py-2 text-sm border border-border rounded-lg bg-background"
            value={sortBy} onChange={e => setSortBy(e.target.value)}>
            <option value="">Без сортировки</option>
            <option value="name_asc">Имя А→Я</option>
            <option value="name_desc">Имя Я→А</option>
            <option value="type_asc">Тип А→Я</option>
            <option value="type_desc">Тип Я→А</option>
          </select>
        </div>
      </div>

      {/* Bulk action bar */}
      {someSelected && (
        <div className="flex items-center gap-3 bg-primary/5 border border-primary/20 rounded-xl px-4 py-3">
          <span className="text-sm font-medium">Выбрано: {selected.size}</span>
          <button onClick={clearSelection} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <X size={12} /> Снять
          </button>
          <div className="flex-1" />
          {isAdmin ? (
            <button onClick={() => setBulkDeleteConfirm(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90">
              <Trash2 size={14} /> Удалить выбранных ({selected.size})
            </button>
          ) : (
            <span className="text-xs text-muted-foreground">Массовое удаление доступно только администратору</span>
          )}
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Загрузка...</div>
      ) : clients.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <User size={40} className="mx-auto opacity-20 mb-3" />
          <p>Клиентов нет</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clients.map((c: any) => {
            const isSelected = selected.has(c.id);
            return (
              <div key={c.id} className={`border rounded-xl bg-card shadow-sm hover:shadow-md transition-all group cursor-pointer relative ${isSelected ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-primary/30"}`}
                onClick={() => navigate(`/clients/${c.id}`)}>
                <button
                  className={`absolute top-3 left-3 z-10 p-0.5 rounded transition-opacity ${isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                  onClick={e => { e.stopPropagation(); toggleSelect(c.id); }}
                >
                  {isSelected ? <CheckSquare size={18} className="text-primary" /> : <Square size={18} className="text-muted-foreground" />}
                </button>
                <div className="p-5 pl-9">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                        {c.type === "wholesale" ? <Building2 size={18} /> : <User size={18} />}
                      </div>
                      <div>
                        <div className="font-semibold text-sm group-hover:text-primary transition-colors">{c.name}</div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${TYPE_COLOR[c.type] || "bg-gray-100 text-gray-600"}`}>
                            {TYPE_LABEL[c.type] || c.type}
                          </span>
                          {c.importedAt && <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">Импорт</span>}
                          {c.noOrder && <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 font-medium flex items-center gap-0.5"><AlertTriangle size={10} /> Нет заказов</span>}
                          {c.prepaymentOnly && <span className="text-xs px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium flex items-center gap-0.5"><Lock size={10} /> Предоплата</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                      <button onClick={() => openEdit(c)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors">
                        <Edit2 size={14} />
                      </button>
                      {isAdmin ? (
                        <button onClick={() => setDeleteTarget({ id: c.id, name: c.name })} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors" title="Удалить">
                          <Trash2 size={14} />
                        </button>
                      ) : (
                        <button onClick={() => setRequestDeleteClientTarget({ id: c.id, name: c.name })} className="p-1.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors" title="Запросить удаление">
                          <Send size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {c.phones?.length > 0 && (
                    <div className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                      <Phone size={12} className="shrink-0" />
                      <span>{c.phones[0].phone}</span>
                      {c.phones.length > 1 && <span className="text-xs">+{c.phones.length - 1}</span>}
                    </div>
                  )}
                  {c.emails?.length > 0 && (
                    <div className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                      <Mail size={12} className="shrink-0" />
                      <span className="truncate">{c.emails[0].email}</span>
                    </div>
                  )}
                  {c.comment && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{c.comment}</p>}
                </div>

                <div className="border-t border-border px-5 py-3 flex items-center justify-between bg-muted/20 rounded-b-xl">
                  <div className="flex items-center gap-3">
                    {c.vehicles?.length > 0 ? (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Car size={12} />
                        <span>{c.vehicles.length} авто</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/50">
                        <Car size={12} />
                        <span>Нет авто</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity font-medium">
                    Открыть <ChevronRight size={12} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bulk delete confirmation */}
      {bulkDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setBulkDeleteConfirm(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-bold text-destructive">Удалить {selected.size} клиентов?</h2>
            <p className="text-sm text-muted-foreground">Все выбранные клиенты будут перемещены в корзину. Действие можно отменить в течение 30 дней.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setBulkDeleteConfirm(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleBulkDelete} disabled={bulkDeleteMut.isPending} className="px-4 py-2 text-sm bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 disabled:opacity-50">
                {bulkDeleteMut.isPending ? "Удаление..." : "Удалить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modal !== "none" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-background">
              <h2 className="text-lg font-bold">{modal === "create" ? "Новый клиент" : "Редактировать клиента"}</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Имя / Название *</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="ФИО или название организации" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Тип</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))}>
                  <option value="retail">Розница</option>
                  <option value="wholesale">Опт</option>
                  <option value="online">Интернет</option>
                </select>
              </div>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.noOrder} onChange={e => setForm(p => ({ ...p, noOrder: e.target.checked }))} />
                  Не работать
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.prepaymentOnly} onChange={e => setForm(p => ({ ...p, prepaymentOnly: e.target.checked }))} />
                  Только предоплата
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Телефоны</label>
                {form.phones.map((ph, i) => (
                  <div key={i} className="flex gap-2 mb-2">
                    <PhoneInput className="flex-1 border border-border rounded-lg px-3 py-1.5 text-sm bg-background" value={ph.phone} onChange={val => setForm(p => ({ ...p, phones: p.phones.map((x, j) => j === i ? { ...x, phone: val } : x) }))} />
                    <input className="w-28 border border-border rounded-lg px-3 py-1.5 text-sm bg-background" value={ph.label} onChange={e => setForm(p => ({ ...p, phones: p.phones.map((x, j) => j === i ? { ...x, label: e.target.value } : x) }))} placeholder="Метка" />
                  </div>
                ))}
                <button onClick={() => setForm(p => ({ ...p, phones: [...p.phones, { phone: "", label: "" }] }))} className="text-xs text-primary hover:underline">+ Добавить телефон</button>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Комментарий</label>
                <textarea className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none" rows={2} value={form.comment} onChange={e => setForm(p => ({ ...p, comment: e.target.value }))} />
              </div>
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
          entityType="client"
          entityId={deleteTarget.id}
          entityName={deleteTarget.name}
          isDeleting={deleteMut.isPending}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleConfirmDelete}
        />
      )}
      {requestDeleteClientTarget && (
        <RequestDeleteModal
          entityType="client"
          entityId={requestDeleteClientTarget.id}
          entityDescription={`Клиент: ${requestDeleteClientTarget.name}`}
          onClose={() => setRequestDeleteClientTarget(null)}
        />
      )}
    </div>
  );
}
