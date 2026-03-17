import { useState } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { useClient, useUpdateClient, useLinkedDocuments } from "@/lib/api";
import {
  ArrowLeft, Edit2, Phone, Mail, Car, Plus, Trash2, Save, X,
  User, Building2, AlertTriangle, Lock, Calendar, Hash, FileText, Loader2, ShoppingCart
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import PhoneInput from "@/components/PhoneInput";

const TYPE_LABEL: Record<string, string> = { retail: "Розница", wholesale: "Опт", online: "Интернет" };
const TYPE_COLOR: Record<string, string> = {
  retail: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  wholesale: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  online: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
};

const emptyVehicle = () => ({ make: "", model: "", year: "", vin: "", bodyNumber: "", notes: "" });

export default function ClientDetailPage() {
  const [, params] = useRoute("/clients/:id");
  const [, navigate] = useLocation();
  const clientId = parseInt(params?.id || "0");
  const { toast } = useToast();

  const { data: client, isLoading, refetch } = useClient(clientId);
  const updateMut = useUpdateClient();
  const { data: linkedDocs } = useLinkedDocuments("client", clientId);
  const clientOrders = linkedDocs?.orders ?? [];

  const [editingInfo, setEditingInfo] = useState(false);
  const [infoForm, setInfoForm] = useState<any>(null);

  const [vehicleModal, setVehicleModal] = useState<"none" | "add" | "edit">("none");
  const [editingVehicleIndex, setEditingVehicleIndex] = useState<number | null>(null);
  const [vehicleForm, setVehicleForm] = useState(emptyVehicle());

  function startEditInfo() {
    setInfoForm({
      name: client.name,
      type: client.type,
      comment: client.comment || "",
      noOrder: client.noOrder,
      prepaymentOnly: client.prepaymentOnly,
      phones: client.phones?.length ? [...client.phones] : [{ phone: "", label: "Основной" }],
      emails: client.emails?.length ? [...client.emails] : [],
    });
    setEditingInfo(true);
  }

  async function saveInfo() {
    try {
      await updateMut.mutateAsync({
        id: clientId,
        data: {
          ...infoForm,
          phones: infoForm.phones.filter((p: any) => p.phone),
          emails: infoForm.emails.filter((e: any) => e.email),
        },
      });
      toast({ title: "Данные клиента обновлены" });
      refetch();
      setEditingInfo(false);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  function openAddVehicle() {
    setVehicleForm(emptyVehicle());
    setVehicleModal("add");
  }

  function openEditVehicle(idx: number) {
    const v = client.vehicles[idx];
    setVehicleForm({
      make: v.make || "", model: v.model || "", year: v.year ? String(v.year) : "",
      vin: v.vin || "", bodyNumber: v.bodyNumber || "", notes: v.notes || "",
    });
    setEditingVehicleIndex(idx);
    setVehicleModal("edit");
  }

  async function saveVehicle() {
    const newVehicle = {
      make: vehicleForm.make,
      model: vehicleForm.model,
      year: vehicleForm.year ? parseInt(vehicleForm.year) : null,
      vin: vehicleForm.vin || null,
      bodyNumber: vehicleForm.bodyNumber || null,
      notes: vehicleForm.notes || null,
    };
    const vehicles = [...(client.vehicles || [])];
    if (vehicleModal === "add") {
      vehicles.push(newVehicle);
    } else if (vehicleModal === "edit" && editingVehicleIndex !== null) {
      vehicles[editingVehicleIndex] = { ...vehicles[editingVehicleIndex], ...newVehicle };
    }
    try {
      await updateMut.mutateAsync({ id: clientId, data: { vehicles } });
      toast({ title: vehicleModal === "add" ? "Автомобиль добавлен" : "Автомобиль обновлён" });
      refetch();
      setVehicleModal("none");
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function deleteVehicle(idx: number) {
    const vehicles = (client.vehicles || []).filter((_: any, i: number) => i !== idx);
    try {
      await updateMut.mutateAsync({ id: clientId, data: { vehicles } });
      toast({ title: "Автомобиль удалён" });
      refetch();
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
        <Loader2 size={20} className="animate-spin" /> Загрузка...
      </div>
    );
  }

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <p className="text-muted-foreground">Клиент не найден</p>
        <button onClick={() => navigate("/clients")} className="flex items-center gap-2 text-sm text-primary hover:underline">
          <ArrowLeft size={14} /> Назад к списку
        </button>
      </div>
    );
  }

  const vehicles: any[] = client.vehicles || [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate("/clients")} className="p-2 rounded-lg border border-border hover:bg-muted text-muted-foreground">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{client.name}</h1>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLOR[client.type] || "bg-gray-100"}`}>
              {TYPE_LABEL[client.type] || client.type}
            </span>
            {client.noOrder && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium flex items-center gap-1">
                <AlertTriangle size={10} /> Не работать
              </span>
            )}
            {client.prepaymentOnly && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium flex items-center gap-1">
                <Lock size={10} /> Предоплата
              </span>
            )}
          </div>
        </div>
        <button onClick={startEditInfo} className="flex items-center gap-2 px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted font-medium">
          <Edit2 size={14} /> Редактировать
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-border rounded-xl p-5 bg-card space-y-4">
          <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Контактные данные</h2>
          {client.phones?.length > 0 ? (
            <div className="space-y-2">
              {client.phones.map((ph: any, i: number) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <Phone size={14} className="text-muted-foreground shrink-0" />
                  <span className="font-medium">{ph.phone}</span>
                  {ph.label && <span className="text-muted-foreground text-xs">({ph.label})</span>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic">Телефоны не указаны</p>
          )}
          {client.emails?.length > 0 && (
            <div className="space-y-2">
              {client.emails.map((em: any, i: number) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <Mail size={14} className="text-muted-foreground shrink-0" />
                  <span>{em.email}</span>
                  {em.label && <span className="text-muted-foreground text-xs">({em.label})</span>}
                </div>
              ))}
            </div>
          )}
          {client.comment && (
            <div className="pt-2 border-t border-border">
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <FileText size={14} className="shrink-0 mt-0.5" />
                <p>{client.comment}</p>
              </div>
            </div>
          )}
          {!client.phones?.length && !client.emails?.length && !client.comment && (
            <p className="text-sm text-muted-foreground italic">Нет данных</p>
          )}
        </div>

        <div className="border border-border rounded-xl p-5 bg-card">
          <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-1">Информация</h2>
          <div className="space-y-2 text-sm mt-4">
            <div className="flex justify-between">
              <span className="text-muted-foreground">ID клиента</span>
              <span className="font-mono font-medium">#{client.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Тип</span>
              <span>{TYPE_LABEL[client.type] || client.type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ограничения</span>
              <span>{[client.noOrder && "Нет заказов", client.prepaymentOnly && "Предоплата"].filter(Boolean).join(", ") || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Дата добавления</span>
              <span>{client.createdAt ? new Date(client.createdAt).toLocaleDateString("ru-RU") : "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Автомобилей</span>
              <span className="font-semibold">{vehicles.length}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border border-border rounded-xl p-5 bg-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Car size={16} className="text-primary" /> Автомобили клиента
            {vehicles.length > 0 && (
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{vehicles.length}</span>
            )}
          </h2>
          <button onClick={openAddVehicle}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 font-medium">
            <Plus size={14} /> Добавить авто
          </button>
        </div>

        {vehicles.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <Car size={32} className="mx-auto opacity-20 mb-2" />
            <p className="text-sm">Автомобилей не добавлено</p>
            <button onClick={openAddVehicle} className="mt-2 text-sm text-primary hover:underline">Добавить первый автомобиль</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {vehicles.map((v: any, idx: number) => (
              <div key={idx} className="border border-border rounded-xl p-4 hover:bg-muted/20 transition-colors group">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Car size={14} className="text-primary" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm">
                        {[v.make, v.model].filter(Boolean).join(" ") || "Автомобиль"}
                      </div>
                      {v.year && <div className="text-xs text-muted-foreground">{v.year} г.</div>}
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => openEditVehicle(idx)} className="p-1.5 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary">
                      <Edit2 size={13} />
                    </button>
                    <button onClick={() => deleteVehicle(idx)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  {v.vin && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Hash size={11} className="shrink-0" />
                      <span className="font-mono">VIN: {v.vin}</span>
                    </div>
                  )}
                  {v.bodyNumber && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Hash size={11} className="shrink-0" />
                      <span className="font-mono">Кузов: {v.bodyNumber}</span>
                    </div>
                  )}
                  {v.notes && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <FileText size={11} className="shrink-0" />
                      <span>{v.notes}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Orders section */}
      <div className="border border-border rounded-xl p-5 bg-card">
        <h2 className="font-semibold flex items-center gap-2 mb-4">
          <ShoppingCart size={16} className="text-primary" /> Заказы клиента
          {clientOrders.length > 0 && (
            <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{clientOrders.length}</span>
          )}
        </h2>
        {clientOrders.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <ShoppingCart size={28} className="mx-auto opacity-20 mb-2" />
            <p className="text-sm">Заказов нет</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {clientOrders.map((o: any) => {
              const STATUS_COLORS: Record<string, string> = {
                new: "bg-blue-100 text-blue-700", in_work: "bg-yellow-100 text-yellow-700",
                issued: "bg-green-100 text-green-700", cancelled: "bg-gray-100 text-gray-600",
                closed: "bg-purple-100 text-purple-700",
              };
              const STATUS_LABELS: Record<string, string> = {
                new: "Новый", in_work: "В работе", issued: "Выдано", cancelled: "Отменён", closed: "Закрыт",
              };
              return (
                <div key={o.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <Link href={`/orders/${o.id}`} className="font-mono font-semibold text-primary hover:underline text-sm">
                      #{o.number}
                    </Link>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[o.status] || "bg-gray-100 text-gray-600"}`}>
                      {STATUS_LABELS[o.status] || o.status}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(o.createdAt).toLocaleDateString("ru-RU")}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editingInfo && infoForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setEditingInfo(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 className="text-lg font-bold">Редактировать клиента</h2>
              <button onClick={() => setEditingInfo(false)} className="p-1.5 rounded hover:bg-muted text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="overflow-y-auto flex-1 p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Имя / Название *</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={infoForm.name}
                  onChange={e => setInfoForm((p: any) => ({ ...p, name: e.target.value }))} placeholder="ФИО или название" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Тип клиента</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={infoForm.type}
                  onChange={e => setInfoForm((p: any) => ({ ...p, type: e.target.value }))}>
                  <option value="retail">Розница</option>
                  <option value="wholesale">Опт</option>
                  <option value="online">Интернет</option>
                </select>
              </div>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={infoForm.noOrder} onChange={e => setInfoForm((p: any) => ({ ...p, noOrder: e.target.checked }))} />
                  Не работать
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={infoForm.prepaymentOnly} onChange={e => setInfoForm((p: any) => ({ ...p, prepaymentOnly: e.target.checked }))} />
                  Только предоплата
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Телефоны</label>
                {infoForm.phones.map((ph: any, i: number) => (
                  <div key={i} className="flex gap-2 mb-2">
                    <PhoneInput className="flex-1 border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                      value={ph.phone}
                      onChange={val => setInfoForm((p: any) => ({ ...p, phones: p.phones.map((x: any, j: number) => j === i ? { ...x, phone: val } : x) }))} />
                    <input className="w-28 border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                      value={ph.label}
                      onChange={e => setInfoForm((p: any) => ({ ...p, phones: p.phones.map((x: any, j: number) => j === i ? { ...x, label: e.target.value } : x) }))}
                      placeholder="Метка" />
                    {infoForm.phones.length > 1 && (
                      <button onClick={() => setInfoForm((p: any) => ({ ...p, phones: p.phones.filter((_: any, j: number) => j !== i) }))} className="p-1.5 text-muted-foreground hover:text-destructive">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ))}
                <button onClick={() => setInfoForm((p: any) => ({ ...p, phones: [...p.phones, { phone: "", label: "" }] }))} className="text-xs text-primary hover:underline">+ Добавить телефон</button>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Электронная почта</label>
                {infoForm.emails.map((em: any, i: number) => (
                  <div key={i} className="flex gap-2 mb-2">
                    <input className="flex-1 border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                      value={em.email}
                      onChange={e => setInfoForm((p: any) => ({ ...p, emails: p.emails.map((x: any, j: number) => j === i ? { ...x, email: e.target.value } : x) }))}
                      placeholder="email@example.com" />
                    <input className="w-28 border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                      value={em.label}
                      onChange={e => setInfoForm((p: any) => ({ ...p, emails: p.emails.map((x: any, j: number) => j === i ? { ...x, label: e.target.value } : x) }))}
                      placeholder="Метка" />
                    <button onClick={() => setInfoForm((p: any) => ({ ...p, emails: p.emails.filter((_: any, j: number) => j !== i) }))} className="p-1.5 text-muted-foreground hover:text-destructive">
                      <X size={14} />
                    </button>
                  </div>
                ))}
                <button onClick={() => setInfoForm((p: any) => ({ ...p, emails: [...p.emails, { email: "", label: "" }] }))} className="text-xs text-primary hover:underline">+ Добавить email</button>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Комментарий</label>
                <textarea className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none" rows={3}
                  value={infoForm.comment} onChange={e => setInfoForm((p: any) => ({ ...p, comment: e.target.value }))} />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3">
              <button onClick={() => setEditingInfo(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={saveInfo} disabled={!infoForm.name || updateMut.isPending}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                {updateMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {updateMut.isPending ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {vehicleModal !== "none" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setVehicleModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 className="font-bold flex items-center gap-2">
                <Car size={16} className="text-primary" />
                {vehicleModal === "add" ? "Добавить автомобиль" : "Редактировать автомобиль"}
              </h2>
              <button onClick={() => setVehicleModal("none")} className="p-1.5 rounded hover:bg-muted text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Марка *</label>
                  <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                    value={vehicleForm.make} onChange={e => setVehicleForm(p => ({ ...p, make: e.target.value }))}
                    placeholder="Toyota, BMW, ВАЗ..." />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Модель</label>
                  <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                    value={vehicleForm.model} onChange={e => setVehicleForm(p => ({ ...p, model: e.target.value }))}
                    placeholder="Camry, X5, 2110..." />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 flex items-center gap-1.5">
                  <Calendar size={13} /> Год выпуска
                </label>
                <input type="number" min="1900" max="2030"
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={vehicleForm.year} onChange={e => setVehicleForm(p => ({ ...p, year: e.target.value }))}
                  placeholder="2018" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 flex items-center gap-1.5">
                  <Hash size={13} /> VIN номер
                </label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background font-mono"
                  value={vehicleForm.vin} onChange={e => setVehicleForm(p => ({ ...p, vin: e.target.value.toUpperCase() }))}
                  placeholder="17 символов (например: JN1AZ4EH2FM450000)" maxLength={17} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 flex items-center gap-1.5">
                  <Hash size={13} /> Номер кузова
                </label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background font-mono"
                  value={vehicleForm.bodyNumber} onChange={e => setVehicleForm(p => ({ ...p, bodyNumber: e.target.value }))}
                  placeholder="Номер кузова/рамы" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Заметки</label>
                <textarea className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none" rows={2}
                  value={vehicleForm.notes} onChange={e => setVehicleForm(p => ({ ...p, notes: e.target.value }))}
                  placeholder="Цвет, состояние, особенности..." />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3">
              <button onClick={() => setVehicleModal("none")} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={saveVehicle} disabled={!vehicleForm.make || updateMut.isPending}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                {updateMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {updateMut.isPending ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
