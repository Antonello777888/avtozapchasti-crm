import { useState } from "react";
import { useLocation } from "wouter";
import { X, Plus, Trash2 } from "lucide-react";
import { useCreateOrder } from "@/lib/api";
import { useClients } from "@/lib/api";
import { useProducts } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

interface Props { open: boolean; onClose: () => void; }

export default function NewOrderModal({ open, onClose }: Props) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [clientSearch, setClientSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [comment, setComment] = useState("");
  const [items, setItems] = useState<any[]>([]);

  const { data: clientsData } = useClients({ search: clientSearch, limit: 10 });
  const { data: productsData } = useProducts({ search: productSearch, limit: 10 });
  const createMut = useCreateOrder();

  const clients = clientsData?.data ?? [];
  const products = productsData?.data ?? [];

  function addProductItem(product: any) {
    setItems(prev => [...prev, {
      productId: product.id,
      articleSnapshot: product.article,
      brandSnapshot: product.brand,
      nameSnapshot: product.name,
      quantity: 1,
      retailPrice: Number(product.retailPrice || 0),
      costPrice: Number(product.costPrice || 0),
    }]);
    setProductSearch("");
  }

  function addCustomItem() {
    setItems(prev => [...prev, { productId: null, articleSnapshot: "", brandSnapshot: "", nameSnapshot: "", quantity: 1, retailPrice: 0, costPrice: 0 }]);
  }

  function updateItem(idx: number, field: string, value: any) {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  }

  function removeItem(idx: number) {
    setItems(prev => prev.filter((_, i) => i !== idx));
  }

  const total = items.reduce((s, i) => s + Number(i.quantity) * Number(i.retailPrice), 0);

  async function handleCreate() {
    try {
      const order = await createMut.mutateAsync({
        clientId: selectedClient?.id || null,
        comment,
        items: items.map(it => ({
          ...it, quantity: String(it.quantity), retailPrice: String(it.retailPrice), costPrice: String(it.costPrice || 0),
        })),
      });
      toast({ title: "Заказ создан", description: order.number });
      onClose();
      navigate(`/orders/${order.id}`);
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <h2 className="text-lg font-bold">Новый заказ</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X size={20} /></button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-5">
          {/* Client selection */}
          <div>
            <label className="block text-sm font-medium mb-1">Клиент</label>
            {selectedClient ? (
              <div className="flex items-center gap-3 p-3 border border-border rounded-lg bg-muted/30">
                <div className="flex-1">
                  <div className="font-medium">{selectedClient.name}</div>
                  <div className="text-xs text-muted-foreground capitalize">{selectedClient.type}</div>
                </div>
                <button onClick={() => setSelectedClient(null)} className="text-muted-foreground hover:text-destructive"><X size={16} /></button>
              </div>
            ) : (
              <div className="relative">
                <input
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Поиск клиента..."
                  value={clientSearch}
                  onChange={e => setClientSearch(e.target.value)}
                />
                {clientSearch && clients.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-background border border-border rounded-lg shadow-lg max-h-40 overflow-y-auto">
                    {clients.map((c: any) => (
                      <button key={c.id} onClick={() => { setSelectedClient(c); setClientSearch(""); }}
                        className="w-full text-left px-3 py-2 hover:bg-muted text-sm">
                        <div className="font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground capitalize">{c.type}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Comment */}
          <div>
            <label className="block text-sm font-medium mb-1">Комментарий</label>
            <textarea
              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              rows={2} value={comment} onChange={e => setComment(e.target.value)}
              placeholder="Примечание к заказу..."
            />
          </div>

          {/* Products */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium">Товары</label>
              <button onClick={addCustomItem} className="text-xs text-primary hover:underline flex items-center gap-1">
                <Plus size={12} /> Добавить вручную
              </button>
            </div>

            {/* Product search */}
            <div className="relative mb-3">
              <input
                className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Поиск товара по артикулу или названию..."
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
              />
              {productSearch && products.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-background border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {products.map((p: any) => (
                    <button key={p.id} onClick={() => addProductItem(p)}
                      className="w-full text-left px-3 py-2 hover:bg-muted text-sm">
                      <div className="font-medium">{p.article} — {p.brand} {p.name}</div>
                      <div className="text-xs text-muted-foreground">Цена: {Number(p.retailPrice || 0).toLocaleString("ru-RU")} ₽</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Items table */}
            {items.length > 0 && (
              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Товар</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-20">Кол-во</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-28">Цена</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-28">Сумма</th>
                      <th className="w-8 px-2 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={idx} className="border-t border-border">
                        <td className="px-3 py-2">
                          <input className="w-full text-xs border border-border rounded px-2 py-1 bg-background"
                            value={item.nameSnapshot}
                            onChange={e => updateItem(idx, "nameSnapshot", e.target.value)}
                            placeholder="Название товара" />
                          <input className="w-full text-xs border border-border rounded px-2 py-1 mt-1 bg-background font-mono"
                            value={item.articleSnapshot}
                            onChange={e => updateItem(idx, "articleSnapshot", e.target.value)}
                            placeholder="Артикул" />
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" min="1"
                            className="w-full text-right text-xs border border-border rounded px-2 py-1 bg-background"
                            value={item.quantity}
                            onChange={e => updateItem(idx, "quantity", e.target.value)} />
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" min="0" step="0.01"
                            className="w-full text-right text-xs border border-border rounded px-2 py-1 bg-background"
                            value={item.retailPrice}
                            onChange={e => updateItem(idx, "retailPrice", e.target.value)} />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs">
                          {(Number(item.quantity) * Number(item.retailPrice)).toLocaleString("ru-RU", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-2 py-2">
                          <button onClick={() => removeItem(idx)} className="text-muted-foreground hover:text-destructive">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-muted/30 border-t border-border">
                    <tr>
                      <td colSpan={3} className="px-3 py-2 text-sm font-semibold text-right">Итого:</td>
                      <td className="px-3 py-2 text-right font-mono font-bold">{total.toLocaleString("ru-RU", { minimumFractionDigits: 2 })} ₽</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 border-t border-border flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors">
            Отмена
          </button>
          <button
            onClick={handleCreate}
            disabled={createMut.isPending}
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium transition-colors"
          >
            {createMut.isPending ? "Создание..." : "Создать заказ"}
          </button>
        </div>
      </div>
    </div>
  );
}
