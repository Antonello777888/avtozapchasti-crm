import { useState } from "react";
import { useLocation } from "wouter";
import { X, Plus, Trash2, UserPlus, AlertCircle } from "lucide-react";
import { useCreateOrder, useClients, useProducts, useCreateClient } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

interface Props { open: boolean; onClose: () => void; }

type ClientType = "retail" | "wholesale" | "online";

export default function NewOrderModal({ open, onClose }: Props) {
  const [, navigate] = useLocation();
  const { toast } = useToast();

  // Client state
  const [clientSearch, setClientSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [showClientCreate, setShowClientCreate] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");
  const [newClientType, setNewClientType] = useState<ClientType>("retail");

  // Order state
  const [comment, setComment] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [noClientError, setNoClientError] = useState(false);

  const { data: clientsData, refetch: refetchClients } = useClients({ search: clientSearch, limit: 10 });
  const { data: productsData } = useProducts({ search: productSearch, limit: 10 });
  const createOrderMut = useCreateOrder();
  const createClientMut = useCreateClient();

  const clients: any[] = clientsData?.data ?? [];
  const products: any[] = productsData?.data ?? [];

  // ── Client ──────────────────────────────────────────────
  function selectClient(c: any) {
    setSelectedClient(c);
    setClientSearch("");
    setNoClientError(false);
  }

  async function handleCreateClient() {
    if (!newClientName.trim()) {
      toast({ title: "Введите имя клиента", variant: "destructive" });
      return;
    }
    try {
      const client = await createClientMut.mutateAsync({
        name: newClientName.trim(),
        type: newClientType,
        phones: newClientPhone.trim() ? [{ phone: newClientPhone.trim(), label: "Основной" }] : [],
      });
      selectClient(client);
      setShowClientCreate(false);
      setNewClientName("");
      setNewClientPhone("");
      toast({ title: "Клиент создан", description: newClientName });
    } catch (e: any) {
      toast({ title: "Ошибка создания клиента", description: e.message, variant: "destructive" });
    }
  }

  // ── Products ──────────────────────────────────────────────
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

  // ── Submit ──────────────────────────────────────────────
  async function handleCreate() {
    if (!selectedClient) {
      setNoClientError(true);
      toast({ title: "Выберите клиента", description: "Заказ невозможно создать без клиента", variant: "destructive" });
      return;
    }
    try {
      const order = await createOrderMut.mutateAsync({
        clientId: selectedClient.id,
        comment,
        items: items.map(it => ({
          ...it,
          quantity: String(it.quantity),
          retailPrice: String(it.retailPrice),
          costPrice: String(it.costPrice || 0),
        })),
      });
      toast({ title: `Заказ №${order.number} создан` });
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
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-bold">Новый заказ</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted"><X size={18} /></button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-5">

          {/* ── Client ── */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-semibold">
                Клиент <span className="text-destructive">*</span>
              </label>
              {!selectedClient && !showClientCreate && (
                <button
                  onClick={() => { setShowClientCreate(true); setClientSearch(""); }}
                  className="flex items-center gap-1 text-xs text-primary hover:underline font-medium"
                >
                  <UserPlus size={13} /> Создать клиента
                </button>
              )}
            </div>

            {/* Selected client pill */}
            {selectedClient ? (
              <div className="flex items-center gap-3 px-4 py-3 border border-primary/40 rounded-lg bg-primary/5">
                <div className="flex-1">
                  <div className="font-medium text-sm">{selectedClient.name}</div>
                  {(selectedClient.phones?.[0]?.phone || selectedClient.phone) && (
                    <div className="text-xs text-muted-foreground">{selectedClient.phones?.[0]?.phone || selectedClient.phone}</div>
                  )}
                </div>
                <button onClick={() => setSelectedClient(null)} className="text-muted-foreground hover:text-destructive transition-colors">
                  <X size={15} />
                </button>
              </div>
            ) : showClientCreate ? (
              /* ── Inline client creation ── */
              <div className="border border-border rounded-lg p-4 space-y-3 bg-muted/20">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Новый клиент</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium mb-1">Наименование / ФИО <span className="text-destructive">*</span></label>
                    <input
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                      placeholder="ООО Ромашка или Иванов Иван"
                      value={newClientName}
                      onChange={e => setNewClientName(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Телефон</label>
                    <input
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                      placeholder="+7 999 000 00 00"
                      value={newClientPhone}
                      onChange={e => setNewClientPhone(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Тип</label>
                    <select
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                      value={newClientType}
                      onChange={e => setNewClientType(e.target.value as ClientType)}
                    >
                      <option value="retail">Розница</option>
                      <option value="wholesale">Опт</option>
                      <option value="online">Интернет</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleCreateClient}
                    disabled={createClientMut.isPending}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium"
                  >
                    <Plus size={12} /> {createClientMut.isPending ? "Создание..." : "Создать и выбрать"}
                  </button>
                  <button
                    onClick={() => setShowClientCreate(false)}
                    className="px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-muted"
                  >
                    Отмена
                  </button>
                </div>
              </div>
            ) : (
              /* ── Client search ── */
              <div className="relative">
                <input
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition-colors ${noClientError ? "border-destructive focus:ring-destructive/30" : "border-border"}`}
                  placeholder="Поиск клиента по имени или телефону..."
                  value={clientSearch}
                  onChange={e => { setClientSearch(e.target.value); setNoClientError(false); }}
                />
                {noClientError && (
                  <div className="flex items-center gap-1.5 mt-1 text-xs text-destructive">
                    <AlertCircle size={12} /> Выберите клиента для создания заказа
                  </div>
                )}
                {clientSearch && clients.length > 0 && (
                  <div className="absolute z-20 w-full mt-1 bg-background border border-border rounded-lg shadow-xl max-h-44 overflow-y-auto">
                    {clients.map((c: any) => (
                      <button key={c.id} onClick={() => selectClient(c)}
                        className="w-full text-left px-3 py-2.5 hover:bg-muted text-sm border-b border-border/50 last:border-0">
                        <div className="font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground">{c.phone || (c.type === "company" ? "Юр. лицо" : "Физ. лицо")}</div>
                      </button>
                    ))}
                  </div>
                )}
                {clientSearch && clients.length === 0 && (
                  <div className="absolute z-20 w-full mt-1 bg-background border border-border rounded-lg shadow-xl p-3">
                    <p className="text-sm text-muted-foreground text-center mb-2">Клиент не найден</p>
                    <button
                      onClick={() => { setNewClientName(clientSearch); setShowClientCreate(true); setClientSearch(""); }}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs text-primary border border-primary/30 rounded-lg hover:bg-primary/5"
                    >
                      <UserPlus size={12} /> Создать клиента «{clientSearch}»
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Comment ── */}
          <div>
            <label className="block text-sm font-medium mb-1">Комментарий</label>
            <textarea
              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              rows={2} value={comment} onChange={e => setComment(e.target.value)}
              placeholder="Примечание к заказу..."
            />
          </div>

          {/* ── Products ── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium">Товары</label>
              <button onClick={addCustomItem} className="text-xs text-primary hover:underline flex items-center gap-1">
                <Plus size={12} /> Добавить вручную
              </button>
            </div>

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
                      className="w-full text-left px-3 py-2 hover:bg-muted text-sm border-b border-border/50 last:border-0">
                      <div className="font-medium">{p.article} — {p.brand} {p.name}</div>
                      <div className="text-xs text-muted-foreground">Цена: {Number(p.retailPrice || 0).toLocaleString("ru-RU")} ₽</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Товар</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-20">Кол-во</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-28">Цена, ₽</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-28">Сумма, ₽</th>
                      <th className="w-8 px-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={idx} className="border-t border-border">
                        <td className="px-3 py-2 space-y-1">
                          <input className="w-full text-xs border border-border rounded px-2 py-1 bg-background"
                            value={item.nameSnapshot}
                            onChange={e => updateItem(idx, "nameSnapshot", e.target.value)}
                            placeholder="Название товара" />
                          <input className="w-full text-xs border border-border rounded px-2 py-1 bg-background font-mono text-muted-foreground"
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

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-muted/20">
          <div className="text-xs text-muted-foreground">
            {!selectedClient && <span className="flex items-center gap-1 text-amber-600"><AlertCircle size={12} /> Выберите клиента</span>}
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors">
              Отмена
            </button>
            <button
              onClick={handleCreate}
              disabled={createOrderMut.isPending || !selectedClient}
              className="px-5 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
            >
              {createOrderMut.isPending ? "Создание..." : "Создать заказ"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
