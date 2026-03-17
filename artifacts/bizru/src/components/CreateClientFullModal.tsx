import { useState } from "react";
import { X, Plus, Trash2, Car } from "lucide-react";
import { useCreateClient } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import PhoneInput from "@/components/PhoneInput";

interface Vehicle {
  make: string;
  model: string;
  year: string;
  vin: string;
  bodyNumber: string;
  notes: string;
}

interface Props {
  open: boolean;
  initialName?: string;
  onClose: () => void;
  onCreated: (client: any) => void;
}

const emptyVehicle = (): Vehicle => ({ make: "", model: "", year: "", vin: "", bodyNumber: "", notes: "" });

export default function CreateClientFullModal({ open, initialName = "", onClose, onCreated }: Props) {
  const { toast } = useToast();
  const createMut = useCreateClient();

  const [form, setForm] = useState({
    name: initialName,
    type: "retail",
    comment: "",
    noOrder: false,
    prepaymentOnly: false,
    phones: [{ phone: "", label: "Основной" }],
    emails: [] as { email: string; label: string }[],
    vehicles: [] as Vehicle[],
  });

  // Reset form when modal opens with a new initialName
  const [lastInitial, setLastInitial] = useState(initialName);
  if (open && initialName !== lastInitial) {
    setLastInitial(initialName);
    setForm(f => ({ ...f, name: initialName }));
  }

  function setField<K extends keyof typeof form>(k: K, v: typeof form[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  // Phones
  function setPhone(i: number, field: "phone" | "label", val: string) {
    setForm(f => ({ ...f, phones: f.phones.map((p, j) => j === i ? { ...p, [field]: val } : p) }));
  }
  function addPhone() { setForm(f => ({ ...f, phones: [...f.phones, { phone: "", label: "" }] })); }
  function removePhone(i: number) { setForm(f => ({ ...f, phones: f.phones.filter((_, j) => j !== i) })); }

  // Emails
  function setEmail(i: number, field: "email" | "label", val: string) {
    setForm(f => ({ ...f, emails: f.emails.map((e, j) => j === i ? { ...e, [field]: val } : e) }));
  }
  function addEmail() { setForm(f => ({ ...f, emails: [...f.emails, { email: "", label: "" }] })); }
  function removeEmail(i: number) { setForm(f => ({ ...f, emails: f.emails.filter((_, j) => j !== i) })); }

  // Vehicles
  function setVehicle(i: number, field: keyof Vehicle, val: string) {
    setForm(f => ({ ...f, vehicles: f.vehicles.map((v, j) => j === i ? { ...v, [field]: val } : v) }));
  }
  function addVehicle() { setForm(f => ({ ...f, vehicles: [...f.vehicles, emptyVehicle()] })); }
  function removeVehicle(i: number) { setForm(f => ({ ...f, vehicles: f.vehicles.filter((_, j) => j !== i) })); }

  async function handleSubmit() {
    if (!form.name.trim()) {
      toast({ title: "Введите имя клиента", variant: "destructive" });
      return;
    }
    try {
      const client = await createMut.mutateAsync({
        name: form.name.trim(),
        type: form.type,
        comment: form.comment,
        noOrder: form.noOrder,
        prepaymentOnly: form.prepaymentOnly,
        phones: form.phones.filter(p => p.phone.trim()),
        emails: form.emails.filter(e => e.email.trim()),
        vehicles: form.vehicles.filter(v => v.make.trim()).map(v => ({
          ...v,
          year: v.year ? Number(v.year) : null,
        })),
      });
      toast({ title: "Клиент создан", description: form.name });
      onCreated(client);
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  if (!open) return null;

  const inputCls = "w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30";
  const smallInputCls = "border border-border rounded-lg px-3 py-1.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border sticky top-0 bg-background">
          <h2 className="text-lg font-bold">Новый клиент</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-5">

          {/* Имя */}
          <div>
            <label className="block text-sm font-medium mb-1">Имя / Название <span className="text-destructive">*</span></label>
            <input className={inputCls} value={form.name} onChange={e => setField("name", e.target.value)}
              placeholder="ФИО или название организации" autoFocus />
          </div>

          {/* Тип */}
          <div>
            <label className="block text-sm font-medium mb-1">Тип клиента</label>
            <select className={inputCls} value={form.type} onChange={e => setField("type", e.target.value)}>
              <option value="retail">Розница</option>
              <option value="wholesale">Опт</option>
              <option value="online">Интернет</option>
            </select>
          </div>

          {/* Флаги */}
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={form.noOrder} onChange={e => setField("noOrder", e.target.checked)}
                className="rounded" />
              Не работать
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={form.prepaymentOnly} onChange={e => setField("prepaymentOnly", e.target.checked)}
                className="rounded" />
              Только предоплата
            </label>
          </div>

          {/* Телефоны */}
          <div>
            <label className="block text-sm font-medium mb-2">Телефоны</label>
            <div className="space-y-2">
              {form.phones.map((ph, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <PhoneInput className={`flex-1 ${smallInputCls}`} value={ph.phone}
                    onChange={val => setPhone(i, "phone", val)} />
                  <input className={`w-28 ${smallInputCls}`} value={ph.label}
                    onChange={e => setPhone(i, "label", e.target.value)} placeholder="Метка" />
                  <button onClick={() => removePhone(i)} className="text-muted-foreground hover:text-destructive p-1 rounded">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
            <button onClick={addPhone} className="mt-2 text-xs text-primary hover:underline flex items-center gap-1">
              <Plus size={12} /> Добавить телефон
            </button>
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium mb-2">Email</label>
            <div className="space-y-2">
              {form.emails.map((em, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input className={`flex-1 ${smallInputCls}`} value={em.email}
                    onChange={e => setEmail(i, "email", e.target.value)} placeholder="email@example.com" />
                  <input className={`w-28 ${smallInputCls}`} value={em.label}
                    onChange={e => setEmail(i, "label", e.target.value)} placeholder="Метка" />
                  <button onClick={() => removeEmail(i)} className="text-muted-foreground hover:text-destructive p-1 rounded">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
            <button onClick={addEmail} className="mt-2 text-xs text-primary hover:underline flex items-center gap-1">
              <Plus size={12} /> Добавить email
            </button>
          </div>

          {/* Комментарий */}
          <div>
            <label className="block text-sm font-medium mb-1">Комментарий</label>
            <textarea className={`${inputCls} resize-none`} rows={2} value={form.comment}
              onChange={e => setField("comment", e.target.value)} placeholder="Дополнительная информация..." />
          </div>

          {/* Автомобили */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium flex items-center gap-1.5">
                <Car size={15} className="text-muted-foreground" />
                Автомобили клиента
              </label>
              <button onClick={addVehicle}
                className="text-xs text-primary hover:underline flex items-center gap-1">
                <Plus size={12} /> Добавить авто
              </button>
            </div>

            {form.vehicles.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">Автомобили не добавлены</p>
            ) : (
              <div className="space-y-3">
                {form.vehicles.map((v, i) => (
                  <div key={i} className="border border-border rounded-lg p-3 bg-muted/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        Авто #{i + 1}
                      </span>
                      <button onClick={() => removeVehicle(i)} className="text-muted-foreground hover:text-destructive p-1 rounded">
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-muted-foreground mb-0.5">Марка <span className="text-destructive">*</span></label>
                        <input className={smallInputCls + " w-full"} value={v.make}
                          onChange={e => setVehicle(i, "make", e.target.value)} placeholder="Toyota" />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-0.5">Модель</label>
                        <input className={smallInputCls + " w-full"} value={v.model}
                          onChange={e => setVehicle(i, "model", e.target.value)} placeholder="Camry" />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-0.5">Год</label>
                        <input type="number" className={smallInputCls + " w-full"} value={v.year}
                          onChange={e => setVehicle(i, "year", e.target.value)} placeholder="2020" min="1900" max="2099" />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-0.5">VIN номер</label>
                        <input className={smallInputCls + " w-full font-mono"} value={v.vin}
                          onChange={e => setVehicle(i, "vin", e.target.value.toUpperCase())} placeholder="JT2BG22K..." />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-0.5">Номер кузова</label>
                        <input className={smallInputCls + " w-full font-mono"} value={v.bodyNumber}
                          onChange={e => setVehicle(i, "bodyNumber", e.target.value.toUpperCase())} placeholder="SV32-..." />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-0.5">Заметки</label>
                        <input className={smallInputCls + " w-full"} value={v.notes}
                          onChange={e => setVehicle(i, "notes", e.target.value)} placeholder="Цвет, доп. инфо..." />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3 bg-muted/20">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors">
            Отмена
          </button>
          <button
            onClick={handleSubmit}
            disabled={!form.name.trim() || createMut.isPending}
            className="px-5 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium transition-colors"
          >
            {createMut.isPending ? "Создание..." : "Создать и выбрать"}
          </button>
        </div>
      </div>
    </div>
  );
}
