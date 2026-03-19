import { useState } from "react";
import { Plus, X, Loader2 } from "lucide-react";
import { useCreateSupplier, useCreateWarehouse } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import CreateClientFullModal from "@/components/CreateClientFullModal";

// ─────────────────────────────────────────────────────────────
// Generic wrapper: select + "+" button
// ─────────────────────────────────────────────────────────────
interface QuickSelectProps {
  children: React.ReactNode;
  onAdd: () => void;
  label?: string;
}
export function QuickSelectRow({ children, onAdd, label = "Создать" }: QuickSelectProps) {
  return (
    <div className="flex gap-1.5 items-center">
      <div className="flex-1 min-w-0">{children}</div>
      <button
        type="button"
        onClick={onAdd}
        title={label}
        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg border border-dashed border-primary/60 text-primary hover:bg-primary/10 transition-colors"
      >
        <Plus size={15} />
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Quick Create Supplier
// ─────────────────────────────────────────────────────────────
interface QuickCreateSupplierProps {
  onCreated: (supplier: { id: number; name: string }) => void;
}
export function QuickCreateSupplier({ onCreated }: QuickCreateSupplierProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const { toast } = useToast();
  const createMut = useCreateSupplier();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const supplier = await createMut.mutateAsync({ name: name.trim(), phone: phone.trim() || undefined, contactPerson: contactPerson.trim() || undefined });
      toast({ title: `Поставщик «${supplier.name}» создан` });
      onCreated(supplier);
      setOpen(false);
      setName(""); setPhone(""); setContactPerson("");
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Создать поставщика"
        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg border border-dashed border-primary/60 text-primary hover:bg-primary/10 transition-colors"
      >
        <Plus size={15} />
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm mx-4 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base">Новый поставщик</h3>
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Название <span className="text-red-500">*</span></label>
                <input autoFocus className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={name} onChange={e => setName(e.target.value)} placeholder="ООО «Автодеталь»" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Контактное лицо</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={contactPerson} onChange={e => setContactPerson(e.target.value)} placeholder="Иванов Иван" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Телефон</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={phone} onChange={e => setPhone(e.target.value)} placeholder="+7 (999) 000-00-00" />
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
                <button type="submit" disabled={createMut.isPending || !name.trim()}
                  className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5">
                  {createMut.isPending ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                  Создать
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Quick Create Warehouse
// ─────────────────────────────────────────────────────────────
interface QuickCreateWarehouseProps {
  onCreated: (warehouse: { id: number; name: string }) => void;
}
export function QuickCreateWarehouse({ onCreated }: QuickCreateWarehouseProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const { toast } = useToast();
  const createMut = useCreateWarehouse();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const warehouse = await createMut.mutateAsync({ name: name.trim(), address: address.trim() || undefined });
      toast({ title: `Склад «${warehouse.name}» создан` });
      onCreated(warehouse);
      setOpen(false);
      setName(""); setAddress("");
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Создать склад"
        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg border border-dashed border-primary/60 text-primary hover:bg-primary/10 transition-colors"
      >
        <Plus size={15} />
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm mx-4 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base">Новый склад</h3>
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Название <span className="text-red-500">*</span></label>
                <input autoFocus className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={name} onChange={e => setName(e.target.value)} placeholder="Главный склад" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Адрес</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={address} onChange={e => setAddress(e.target.value)} placeholder="ул. Складская, 1" />
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
                <button type="submit" disabled={createMut.isPending || !name.trim()}
                  className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5">
                  {createMut.isPending ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                  Создать
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Quick Create Client (wraps full modal)
// ─────────────────────────────────────────────────────────────
interface QuickCreateClientProps {
  onCreated: (client: any) => void;
}
export function QuickCreateClient({ onCreated }: QuickCreateClientProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Создать клиента"
        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg border border-dashed border-primary/60 text-primary hover:bg-primary/10 transition-colors"
      >
        <Plus size={15} />
      </button>
      <CreateClientFullModal open={open} onClose={() => setOpen(false)} onCreated={c => { onCreated(c); setOpen(false); }} />
    </>
  );
}
