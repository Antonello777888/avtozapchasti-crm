import { useState, useEffect } from "react";
import { X, Warehouse, Loader2 } from "lucide-react";
import { useCreateProduct, useUnits, useWarehouses } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

interface Props {
  open: boolean;
  initialName?: string;
  initialArticle?: string;
  onClose: () => void;
  onCreated: (product: { id: number; name: string; article?: string; brand?: string; retailPrice?: string; costPrice?: string }) => void;
}

export default function CreateProductModal({ open, initialName = "", initialArticle = "", onClose, onCreated }: Props) {
  const { toast } = useToast();
  const createMut = useCreateProduct();
  const { data: units } = useUnits();
  const { data: warehousesData } = useWarehouses();
  const warehouses: any[] = Array.isArray(warehousesData) ? warehousesData : (warehousesData?.data ?? []);

  const [form, setForm] = useState({
    article: initialArticle,
    brand: "",
    name: initialName,
    unitId: "",
    description: "",
    retailPrice: "",
    costPrice: "",
  });
  const [receiveWh, setReceiveWh] = useState({
    enabled: false,
    warehouseId: "",
    quantity: "",
    costPrice: "",
  });

  const defaultUnit = (units as any[])?.find((u: any) => u.isDefault) ?? (units as any[])?.[0];

  useEffect(() => {
    if (open) {
      const defUnit = (units as any[])?.find((u: any) => u.isDefault) ?? (units as any[])?.[0];
      setForm(f => ({ ...f, name: initialName, article: initialArticle, brand: "", unitId: String(defUnit?.id || ""), description: "", retailPrice: "", costPrice: "" }));
      setReceiveWh({ enabled: false, warehouseId: String(warehouses[0]?.id || ""), quantity: "", costPrice: "" });
    }
  }, [open, units]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      const d: any = {
        ...form,
        unitId: form.unitId ? parseInt(form.unitId) : null,
      };
      if (receiveWh.enabled && receiveWh.warehouseId && receiveWh.quantity) {
        d.receiveToWarehouse = true;
        d.receiveWarehouseId = parseInt(receiveWh.warehouseId);
        d.receiveQuantity = parseFloat(receiveWh.quantity);
        if (receiveWh.costPrice) d.receiveCostPrice = parseFloat(receiveWh.costPrice);
      }
      const product = await createMut.mutateAsync(d);
      toast({ title: "Товар создан" + (receiveWh.enabled && receiveWh.quantity ? ` и оприходован (${receiveWh.quantity} шт.)` : "") });
      onCreated(product);
      onClose();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-lg font-bold">Новый товар</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Артикул</label>
              <input
                className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background font-mono"
                value={form.article}
                onChange={e => setForm(p => ({ ...p, article: e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase() }))}
                placeholder="FI001045"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Бренд</label>
              <input
                className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                value={form.brand}
                onChange={e => setForm(p => ({ ...p, brand: e.target.value }))}
                placeholder="Bosch"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Название <span className="text-red-500">*</span></label>
            <input
              autoFocus
              className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              placeholder="Фильтр масляный"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Единица измерения</label>
            <select
              className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
              value={form.unitId}
              onChange={e => setForm(p => ({ ...p, unitId: e.target.value }))}
            >
              <option value="">Не указана</option>
              {(units || []).map((u: any) => <option key={u.id} value={u.id}>{u.name} ({u.shortName})</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Цена продажи, ₽</label>
              <input
                type="number" min="0" step="0.01"
                className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                value={form.retailPrice}
                onChange={e => setForm(p => ({ ...p, retailPrice: e.target.value }))}
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Себестоимость, ₽</label>
              <input
                type="number" min="0" step="0.01"
                className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                value={form.costPrice}
                onChange={e => setForm(p => ({ ...p, costPrice: e.target.value }))}
                placeholder="0.00"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Описание</label>
            <textarea
              className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none"
              rows={2}
              value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div className="border border-border rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setReceiveWh(p => ({ ...p, enabled: !p.enabled, warehouseId: p.warehouseId || String(warehouses[0]?.id || "") }))}
              className="w-full flex items-center gap-3 px-4 py-3 bg-muted/50 hover:bg-muted/80 text-sm font-medium transition-colors"
            >
              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${receiveWh.enabled ? "bg-primary border-primary" : "border-border"}`}>
                {receiveWh.enabled && <svg className="w-3 h-3 text-primary-foreground" fill="none" viewBox="0 0 12 12"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </div>
              <Warehouse size={14} className="text-muted-foreground" />
              Оприходовать на склад
            </button>
            {receiveWh.enabled && (
              <div className="p-4 space-y-3 border-t border-border bg-background">
                <div>
                  <label className="block text-xs font-medium mb-1 text-muted-foreground">Склад</label>
                  <select
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                    value={receiveWh.warehouseId}
                    onChange={e => setReceiveWh(p => ({ ...p, warehouseId: e.target.value }))}
                  >
                    <option value="">— Выберите склад —</option>
                    {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1 text-muted-foreground">Количество *</label>
                    <input
                      type="number" min="0" step="0.01"
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                      value={receiveWh.quantity}
                      onChange={e => setReceiveWh(p => ({ ...p, quantity: e.target.value }))}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1 text-muted-foreground">Себестоимость</label>
                    <input
                      type="number" min="0" step="0.01"
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                      value={receiveWh.costPrice}
                      onChange={e => setReceiveWh(p => ({ ...p, costPrice: e.target.value }))}
                      placeholder="0.00"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </form>

        <div className="px-5 py-4 border-t border-border flex justify-end gap-3 shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">
            Отмена
          </button>
          <button
            onClick={handleSubmit as any}
            disabled={!form.name.trim() || createMut.isPending}
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium flex items-center gap-1.5"
          >
            {createMut.isPending ? <><Loader2 size={14} className="animate-spin" /> Сохранение...</> : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}
