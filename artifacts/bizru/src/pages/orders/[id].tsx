import { useState, useRef, useEffect } from "react";
import { useRoute, Link, useLocation } from "wouter";
import {
  useOrder, useUpdateOrder, useUpdateOrderItem, useAddOrderItem, useDeleteOrderItem,
  useRealizeOrder, useAddOrderPayment, useWarehouses, useFinanceAccounts,
  useProducts, useAddOrderExtra, useReturnOrder, useCreateSupplierOrder, useSuppliers,
  useDeleteOrder, useMe, useClients, useUsers,
  useDeletePayment, useDeleteRealization, useDeleteReturn, useDeleteOrderExtra,
} from "@/lib/api";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";
import { QuickCreateSupplier } from "@/components/QuickCreate";
import CreateProductModal from "@/components/CreateProductModal";
import {
  ArrowLeft, Plus, Trash2, CreditCard, Send, RotateCcw, Package,
  ChevronDown, AlertTriangle, FileText, TrendingUp, TrendingDown,
  ShoppingBag, ArrowUpCircle, ArrowDownCircle, X, Search, Pencil, Lock, Check,
} from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: "Новый", color: "bg-blue-100 text-blue-700" },
  in_work: { label: "В работе", color: "bg-yellow-100 text-yellow-700" },
  issued: { label: "Выдано", color: "bg-green-100 text-green-700" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-600" },
  return: { label: "Возврат", color: "bg-red-100 text-red-700" },
  issued_to_realize: { label: "Выдано на реализацию", color: "bg-orange-100 text-orange-700" },
  invoiced: { label: "Выставлен счёт", color: "bg-purple-100 text-purple-700" },
  debt: { label: "Долг", color: "bg-red-100 text-red-900" },
  realized_not_issued: { label: "Реализован, не выдан", color: "bg-teal-100 text-teal-700" },
};

const SUPPLY_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "Ожидает", color: "text-yellow-600" },
  partial: { label: "Частично", color: "text-orange-600" },
  supplied: { label: "На складе", color: "text-green-600" },
};

const ITEM_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "Ожидает", color: "bg-gray-100 text-gray-600" },
  realized: { label: "Реализован", color: "bg-green-100 text-green-700" },
  returned: { label: "Возврат", color: "bg-red-100 text-red-700" },
  cancelled: { label: "Отменён", color: "bg-gray-100 text-gray-500" },
};

const ACCOUNT_TYPE: Record<string, string> = { cash: "Наличные", terminal: "Терминал", bank: "Банк" };

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function margin(retail: any, cost: any): string {
  const r = Number(retail || 0), c = Number(cost || 0);
  if (r <= 0) return "—";
  return ((r - c) / r * 100).toFixed(1) + "%";
}

export default function OrderDetailPage() {
  const [, params] = useRoute("/orders/:id");
  const id = parseInt(params?.id || "0");
  const { data: order, isLoading, refetch } = useOrder(id);
  const { data: warehouses } = useWarehouses();
  const { data: accounts } = useFinanceAccounts();
  const { data: productsData } = useProducts({ limit: 200 });
  const { data: suppliersData } = useSuppliers();
  const { data: clientsData } = useClients({ limit: 200 });
  const { data: usersData } = useUsers();
  const { toast } = useToast();

  const [, navigate] = useLocation();
  const updateMut = useUpdateOrder();
  const updateItemMut = useUpdateOrderItem();
  const addItemMut = useAddOrderItem();
  const deleteItemMut = useDeleteOrderItem();
  const realizeMut = useRealizeOrder();
  const addPaymentMut = useAddOrderPayment();
  const addExtraMut = useAddOrderExtra();
  const returnMut = useReturnOrder();
  const createSupplierOrderMut = useCreateSupplierOrder();
  const { data: currentUser } = useMe();
  const isAdmin = (currentUser as any)?.role === "admin";
  const deleteOrderMut = useDeleteOrder();
  const deletePaymentMut = useDeletePayment();
  const deleteRealizationMut = useDeleteRealization();
  const deleteReturnMut = useDeleteReturn();
  const deleteExtraMut = useDeleteOrderExtra();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteCascade, setDeleteCascade] = useState(false);
  const [showRequestDelete, setShowRequestDelete] = useState(false);

  const [showAddItem, setShowAddItem] = useState(false);
  const [showCreateProduct, setShowCreateProduct] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const [showPayModal, setShowPayModal] = useState(false);
  const [showRealizeModal, setShowRealizeModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showExtraModal, setShowExtraModal] = useState(false);
  const [showSupplierOrderModal, setShowSupplierOrderModal] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);

  const [selectedRealizeItems, setSelectedRealizeItems] = useState<number[]>([]);
  const [realizeWarehouseId, setRealizeWarehouseId] = useState("");

  const [selectedReturnItems, setSelectedReturnItems] = useState<number[]>([]);
  const [returnToStock, setReturnToStock] = useState(true);
  const [returnReason, setReturnReason] = useState("");
  const [returnWarehouseId, setReturnWarehouseId] = useState("");

  const [payAmount, setPayAmount] = useState("");
  const [payAccountId, setPayAccountId] = useState("");
  const [payComment, setPayComment] = useState("");
  const [payItems, setPayItems] = useState<{ accountId: string; amount: string }[]>([{ accountId: "", amount: "" }]);
  const [mixedPay, setMixedPay] = useState(false);

  const [extraType, setExtraType] = useState<"income" | "expense">("expense");
  const [extraAmount, setExtraAmount] = useState("");
  const [extraDescription, setExtraDescription] = useState("");

  const [supplierOrderSupplierId, setSupplierOrderSupplierId] = useState("");
  const [supplierOrderComment, setSupplierOrderComment] = useState("");
  const [supplierOrderItems, setSupplierOrderItems] = useState<number[]>([]);
  const [supplierOrderCostPrices, setSupplierOrderCostPrices] = useState<Record<number, string>>({});

  const [newItem, setNewItem] = useState({
    nameSnapshot: "", articleSnapshot: "", brandSnapshot: "",
    quantity: "1", retailPrice: "0", costPrice: "0",
  });

  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editItemForm, setEditItemForm] = useState({ quantity: "", retailPrice: "", costPrice: "", notes: "" });

  const [showEditOrderModal, setShowEditOrderModal] = useState(false);
  const [editOrderForm, setEditOrderForm] = useState({ clientId: "", comment: "", internalNote: "", managerId: "" });

  const products = productsData?.data ?? [];
  const suppliers = suppliersData?.data ?? [];
  const clients = clientsData?.data ?? [];
  const users = (usersData as any) ?? [];

  const filteredProducts = productSearch.length > 1
    ? products.filter((p: any) =>
        (p.name?.toLowerCase().includes(productSearch.toLowerCase())) ||
        (p.article?.toLowerCase().includes(productSearch.toLowerCase()))
      ).slice(0, 8)
    : [];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowProductDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  if (isLoading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Загрузка...</div>;
  if (!order) return <div className="text-center py-16 text-muted-foreground">Заказ не найден</div>;

  const st = STATUS_LABELS[order.status] ?? { label: order.status, color: "bg-gray-100 text-gray-600" };
  const pendingItems = (order.items || []).filter((i: any) => i.status === "pending");
  const realizedItems = (order.items || []).filter((i: any) => i.status === "realized");
  const debt = Math.max(0, Number(order.totalRevenue || 0) - Number(order.totalPaid || 0));

  const profit = order.profit || { revenue: 0, cost: 0, grossMargin: 0, extraIncome: 0, extraExpense: 0, netProfit: 0 };

  async function handleChangeStatus(status: string) {
    try {
      await updateMut.mutateAsync({ id, data: { status } });
      refetch();
      setShowStatusMenu(false);
      toast({ title: "Статус обновлён" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  function selectProduct(product: any) {
    setNewItem(p => ({
      ...p,
      nameSnapshot: product.name,
      articleSnapshot: product.article || "",
      brandSnapshot: product.brand || "",
    }));
    setProductSearch(product.name);
    setShowProductDropdown(false);
  }

  async function handleAddItem() {
    if (!newItem.nameSnapshot.trim()) {
      toast({ title: "Укажите название товара", variant: "destructive" });
      return;
    }
    try {
      await addItemMut.mutateAsync({ orderId: id, data: newItem });
      refetch();
      setShowAddItem(false);
      setNewItem({ nameSnapshot: "", articleSnapshot: "", brandSnapshot: "", quantity: "1", retailPrice: "0", costPrice: "0" });
      setProductSearch("");
      toast({ title: "Позиция добавлена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleDeleteItem(itemId: number) {
    if (!confirm("Удалить позицию из заказа?")) return;
    try {
      await deleteItemMut.mutateAsync({ orderId: id, itemId });
      refetch();
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleRealize() {
    try {
      await realizeMut.mutateAsync({
        orderId: id,
        data: {
          itemIds: selectedRealizeItems.length > 0 ? selectedRealizeItems : undefined,
          warehouseId: realizeWarehouseId ? parseInt(realizeWarehouseId) : undefined,
        },
      });
      refetch();
      setShowRealizeModal(false);
      setSelectedRealizeItems([]);
      toast({ title: "Реализация проведена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleReturn() {
    try {
      await returnMut.mutateAsync({
        orderId: id,
        data: {
          itemIds: selectedReturnItems.length > 0 ? selectedReturnItems : undefined,
          returnToStock,
          reason: returnReason,
          warehouseId: returnWarehouseId ? parseInt(returnWarehouseId) : undefined,
        },
      });
      refetch();
      setShowReturnModal(false);
      setSelectedReturnItems([]);
      toast({ title: "Возврат оформлен" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handlePayment() {
    try {
      const items = mixedPay
        ? payItems.filter(p => p.accountId && p.amount).map(p => ({ accountId: parseInt(p.accountId), amount: p.amount }))
        : payAccountId ? [{ accountId: parseInt(payAccountId), amount: payAmount }] : [];
      await addPaymentMut.mutateAsync({
        orderId: id,
        data: { type: "income", totalAmount: payAmount, comment: payComment, items },
      });
      refetch();
      setShowPayModal(false);
      setPayAmount("");
      setPayAccountId("");
      setPayComment("");
      setPayItems([{ accountId: "", amount: "" }]);
      setMixedPay(false);
      toast({ title: "Оплата добавлена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleAddExtra() {
    if (!extraAmount || Number(extraAmount) <= 0) {
      toast({ title: "Укажите сумму", variant: "destructive" });
      return;
    }
    try {
      await addExtraMut.mutateAsync({
        orderId: id,
        data: { type: extraType, amount: extraAmount, description: extraDescription || (extraType === "income" ? "Доп. доход" : "Доп. расход") },
      });
      refetch();
      setShowExtraModal(false);
      setExtraAmount("");
      setExtraDescription("");
      toast({ title: extraType === "income" ? "Доп. доход добавлен" : "Доп. расход добавлен" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleCreateSupplierOrder() {
    const pendingItems = (order.items || []).filter((i: any) => i.status === "pending");
    const soItems = supplierOrderItems.length > 0
      ? pendingItems.filter((i: any) => supplierOrderItems.includes(i.id))
      : pendingItems;
    try {
      await createSupplierOrderMut.mutateAsync({
        supplierId: supplierOrderSupplierId ? parseInt(supplierOrderSupplierId) : undefined,
        customerOrderId: id,
        comment: supplierOrderComment,
        items: soItems.map((i: any) => ({
          productId: i.productId || null,
          orderItemId: i.id,
          nameSnapshot: i.nameSnapshot,
          articleSnapshot: i.articleSnapshot,
          quantity: i.quantity,
          costPrice: supplierOrderCostPrices[i.id] ?? i.costPrice ?? "0",
        })),
      });
      refetch();
      setShowSupplierOrderModal(false);
      toast({ title: "Заказ поставщику создан" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  function startEditItem(item: any) {
    setEditingItemId(item.id);
    setEditItemForm({ quantity: item.quantity, retailPrice: item.retailPrice, costPrice: item.costPrice || "", notes: item.notes || "" });
  }

  async function handleSaveItem() {
    if (!editingItemId) return;
    const item = (order.items || []).find((i: any) => i.id === editingItemId);
    if (item?.status === "realized") {
      const realizedQty = Number(item.quantity);
      if (Number(editItemForm.quantity) < realizedQty) {
        toast({ title: "Нельзя уменьшить количество", description: `По позиции уже реализовано ${realizedQty} шт.`, variant: "destructive" });
        return;
      }
    }
    try {
      await updateItemMut.mutateAsync({ orderId: id, itemId: editingItemId, data: editItemForm });
      refetch();
      setEditingItemId(null);
      toast({ title: "Позиция обновлена" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  function openEditOrderModal() {
    setEditOrderForm({
      clientId: order.clientId ? String(order.clientId) : "",
      comment: order.comment || "",
      internalNote: order.internalNote || "",
      managerId: order.managerId ? String(order.managerId) : "",
    });
    setShowEditOrderModal(true);
  }

  async function handleSaveOrderHeader() {
    const hasRealizations = (order.realizations?.length || 0) > 0;
    const clientChanged = editOrderForm.clientId !== String(order.clientId || "");
    if (hasRealizations && clientChanged) {
      if (!confirm("По заказу уже есть реализации. Смена клиента не отменяет связанные документы. Продолжить?")) return;
    }
    try {
      await updateMut.mutateAsync({
        id,
        data: {
          clientId: editOrderForm.clientId ? parseInt(editOrderForm.clientId) : null,
          comment: editOrderForm.comment,
          internalNote: editOrderForm.internalNote,
          managerId: editOrderForm.managerId ? parseInt(editOrderForm.managerId) : null,
        },
      });
      refetch();
      setShowEditOrderModal(false);
      toast({ title: "Заказ обновлён" });
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <Link href="/orders" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold font-mono">Заказ #{order.number}</h1>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${st.color}`}>{st.label}</span>
            {order.orgName && <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{order.orgName}</span>}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {format(new Date(order.createdAt), "dd MMMM yyyy, HH:mm", { locale: ru })}
            {order.managerName && ` · ${order.managerName}`}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {pendingItems.length > 0 && (
            <button onClick={() => setShowRealizeModal(true)}
              className="flex items-center gap-1.5 bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-green-700 font-medium">
              <Send size={14} /> Реализовать
            </button>
          )}
          {realizedItems.length > 0 && (
            <button onClick={() => setShowReturnModal(true)}
              className="flex items-center gap-1.5 bg-red-500 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-red-600 font-medium">
              <RotateCcw size={14} /> Возврат
            </button>
          )}
          <button onClick={() => setShowPayModal(true)}
            className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-sm hover:bg-primary/90 font-medium">
            <CreditCard size={14} /> Оплата
          </button>
          <button onClick={() => setShowExtraModal(true)}
            className="flex items-center gap-1.5 border border-border px-3 py-1.5 rounded-lg text-sm hover:bg-muted font-medium">
            <ArrowDownCircle size={14} /> Расход/доход
          </button>
          <button onClick={() => {
              const prices: Record<number, string> = {};
              (order.items || []).filter((i: any) => i.status === "pending").forEach((i: any) => {
                prices[i.id] = i.costPrice || "";
              });
              setSupplierOrderCostPrices(prices);
              setShowSupplierOrderModal(true);
            }}
            className="flex items-center gap-1.5 border border-border px-3 py-1.5 rounded-lg text-sm hover:bg-muted font-medium">
            <ShoppingBag size={14} /> Заказ поставщику
          </button>
          <button
            onClick={() => isAdmin ? (setDeleteCascade(false), setShowDeleteModal(true)) : setShowRequestDelete(true)}
            className="flex items-center gap-1.5 border border-red-300 text-red-600 px-3 py-1.5 rounded-lg text-sm hover:bg-red-50 dark:hover:bg-red-950/30 font-medium">
            <Trash2 size={14} /> {isAdmin ? "Удалить" : "Запросить удаление"}
          </button>
          <div className="relative">
            <button onClick={() => setShowStatusMenu(!showStatusMenu)}
              className="flex items-center gap-1.5 border border-border px-3 py-1.5 rounded-lg text-sm hover:bg-muted font-medium">
              Статус <ChevronDown size={14} />
            </button>
            {showStatusMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowStatusMenu(false)} />
                <div className="absolute right-0 top-full mt-1 w-52 bg-background border border-border rounded-lg shadow-lg z-20">
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <button key={k} onClick={() => handleChangeStatus(k)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors first:rounded-t-lg last:rounded-b-lg flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${v.color.replace("text-", "bg-").split(" ")[0]}`} />
                      {v.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Client warnings */}
      {order.clientNoOrder && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-300 rounded-xl px-4 py-3 dark:bg-red-950/30">
          <AlertTriangle size={18} className="text-red-600 shrink-0" />
          <div>
            <div className="font-semibold text-red-700 text-sm">⚠ Клиент помечен «Не заказывать»</div>
            <div className="text-xs text-red-600">Работа с этим клиентом ограничена. Уточните у администратора.</div>
          </div>
        </div>
      )}
      {order.clientPrepaymentOnly && (
        <div className="flex items-center gap-3 bg-yellow-50 border border-yellow-300 rounded-xl px-4 py-3 dark:bg-yellow-950/30">
          <AlertTriangle size={18} className="text-yellow-600 shrink-0" />
          <div>
            <div className="font-semibold text-yellow-700 text-sm">⚠ Только по предоплате</div>
            <div className="text-xs text-yellow-600">Клиент работает только по предоплате. Убедитесь в поступлении оплаты.</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: items + related docs */}
        <div className="lg:col-span-2 space-y-5">
          {/* Items */}
          <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-muted/30">
              <h2 className="font-semibold">Позиции заказа</h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowCreateProduct(true)}
                  className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground border border-dashed border-border rounded-lg px-2.5 py-1 hover:bg-muted transition-colors"
                >
                  <Plus size={13} /> Создать товар
                </button>
                <button onClick={() => setShowAddItem(!showAddItem)}
                  className="flex items-center gap-1.5 text-sm text-primary hover:underline">
                  <Plus size={14} /> Добавить
                </button>
              </div>
            </div>

            {showAddItem && (
              <div className="p-4 border-b border-border bg-blue-50/50 dark:bg-blue-950/20">
                <div className="grid grid-cols-1 gap-2 mb-2">
                  <div ref={searchRef} className="relative">
                    <div className="relative">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        className="w-full pl-8 border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                        placeholder="Поиск товара по названию или артикулу..."
                        value={productSearch}
                        onChange={e => { setProductSearch(e.target.value); setShowProductDropdown(true); setNewItem(p => ({ ...p, nameSnapshot: e.target.value })); }}
                        onFocus={() => setShowProductDropdown(true)}
                      />
                    </div>
                    {showProductDropdown && filteredProducts.length > 0 && (
                      <div className="absolute top-full left-0 right-0 bg-background border border-border rounded-lg shadow-lg z-30 max-h-48 overflow-y-auto mt-1">
                        {filteredProducts.map((p: any) => (
                          <button key={p.id} onMouseDown={() => selectProduct(p)}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center justify-between gap-2">
                            <div>
                              <div className="font-medium">{p.name}</div>
                              {p.article && <div className="text-xs text-muted-foreground font-mono">{p.article} {p.brand && `· ${p.brand}`}</div>}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background font-mono" placeholder="Артикул"
                      value={newItem.articleSnapshot} onChange={e => setNewItem(p => ({ ...p, articleSnapshot: e.target.value }))} />
                    <input className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background" placeholder="Бренд"
                      value={newItem.brandSnapshot} onChange={e => setNewItem(p => ({ ...p, brandSnapshot: e.target.value }))} />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs text-muted-foreground">Кол-во</label>
                      <input type="number" className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                        value={newItem.quantity} onChange={e => setNewItem(p => ({ ...p, quantity: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Розничная цена</label>
                      <input type="number" className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                        value={newItem.retailPrice} onChange={e => setNewItem(p => ({ ...p, retailPrice: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Закупочная цена</label>
                      <input type="number" className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background"
                        value={newItem.costPrice} onChange={e => setNewItem(p => ({ ...p, costPrice: e.target.value }))} />
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => { setShowAddItem(false); setProductSearch(""); }} className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
                  <button onClick={handleAddItem} disabled={addItemMut.isPending}
                    className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50">
                    Добавить
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Товар</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-20">Кол.</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-28">Розн. цена</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-28">Закуп. цена</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-16">Марж.</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground w-24">Сумма</th>
                    <th className="text-center px-2 py-3 font-semibold text-muted-foreground w-20">Состояние</th>
                    <th className="text-center px-2 py-3 font-semibold text-muted-foreground w-20">Статус</th>
                    <th className="w-16 px-2 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {(order.items || []).length === 0 && (
                    <tr><td colSpan={9} className="text-center py-8 text-muted-foreground text-sm">Нет позиций</td></tr>
                  )}
                  {(order.items || []).map((item: any) => {
                    const ist = ITEM_STATUS[item.status] ?? { label: item.status, color: "bg-gray-100 text-gray-600" };
                    const sst = SUPPLY_STATUS[item.supplyStatus] ?? SUPPLY_STATUS.pending;
                    const isEditing = editingItemId === item.id;
                    const canEdit = item.status === "pending";
                    const editQty = isEditing ? editItemForm.quantity : item.quantity;
                    const editRetail = isEditing ? editItemForm.retailPrice : item.retailPrice;
                    const mgn = margin(editRetail, isEditing ? editItemForm.costPrice : item.costPrice);
                    const rowTotal = Number(editQty) * Number(editRetail);
                    return (
                      <tr key={item.id} className={`border-b border-border last:border-0 ${isEditing ? "bg-blue-50/50 dark:bg-blue-950/10" : "hover:bg-muted/20"}`}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-sm">{item.nameSnapshot}</div>
                          {(item.articleSnapshot || item.brandSnapshot) && (
                            <div className="text-xs text-muted-foreground font-mono mt-0.5">
                              {item.articleSnapshot}{item.articleSnapshot && item.brandSnapshot ? " · " : ""}{item.brandSnapshot}
                            </div>
                          )}
                          {isEditing && (
                            <input className="mt-1 w-full border border-border rounded px-2 py-0.5 text-xs bg-background"
                              placeholder="Заметка к позиции"
                              value={editItemForm.notes}
                              onChange={e => setEditItemForm(p => ({ ...p, notes: e.target.value }))} />
                          )}
                          {!isEditing && item.notes && <div className="text-xs text-muted-foreground italic mt-0.5">{item.notes}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {isEditing
                            ? <input type="number" min="0.001" step="any" className="w-16 border border-border rounded px-2 py-0.5 text-sm bg-background text-right"
                                value={editItemForm.quantity} onChange={e => setEditItemForm(p => ({ ...p, quantity: e.target.value }))} />
                            : item.quantity}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-sm">
                          {isEditing
                            ? <input type="number" min="0" step="any" className="w-24 border border-border rounded px-2 py-0.5 text-sm bg-background text-right font-mono"
                                value={editItemForm.retailPrice} onChange={e => setEditItemForm(p => ({ ...p, retailPrice: e.target.value }))} />
                            : fmt(item.retailPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-sm text-muted-foreground">
                          {isEditing
                            ? <input type="number" min="0" step="any" className="w-24 border border-border rounded px-2 py-0.5 text-sm bg-background text-right font-mono"
                                value={editItemForm.costPrice} onChange={e => setEditItemForm(p => ({ ...p, costPrice: e.target.value }))} />
                            : item.costPrice ? fmt(item.costPrice) : "—"}
                        </td>
                        <td className={`px-3 py-2.5 text-right text-xs font-medium ${mgn === "—" ? "text-muted-foreground" : Number(mgn) > 0 ? "text-green-600" : "text-destructive"}`}>{mgn}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-medium text-sm">{fmt(rowTotal)}</td>
                        <td className="px-2 py-2.5 text-center">
                          <span className={`text-xs font-medium ${sst.color}`}>{sst.label}</span>
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${ist.color}`}>{ist.label}</span>
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          {isEditing ? (
                            <div className="flex items-center gap-1 justify-center">
                              <button onClick={handleSaveItem} disabled={updateItemMut.isPending}
                                className="text-green-600 hover:text-green-700 disabled:opacity-50" title="Сохранить">
                                <Check size={14} />
                              </button>
                              <button onClick={() => setEditingItemId(null)} className="text-muted-foreground hover:text-foreground" title="Отмена">
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 justify-center">
                              {canEdit ? (
                                <button onClick={() => startEditItem(item)} className="text-muted-foreground hover:text-primary" title="Редактировать">
                                  <Pencil size={13} />
                                </button>
                              ) : (
                                <span title={`Позиция ${ist.label.toLowerCase()} — редактирование ограничено`} className="text-muted-foreground/40 cursor-help">
                                  <Lock size={12} />
                                </span>
                              )}
                              {item.status === "pending" && (
                                <button onClick={() => handleDeleteItem(item.id)} className="text-muted-foreground hover:text-destructive" title="Удалить позицию">
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Related Documents */}
          {((order.payments?.length || 0) + (order.extras?.length || 0) + (order.realizations?.length || 0) + (order.returns?.length || 0) + (order.supplierOrders?.length || 0)) > 0 && (
            <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
              <div className="px-5 py-3.5 border-b border-border bg-muted/30">
                <h2 className="font-semibold flex items-center gap-2"><FileText size={16} /> Связанные документы</h2>
              </div>
              <div className="divide-y divide-border">
                {/* Payments */}
                {(order.payments || []).map((p: any) => (
                  <div key={`pay-${p.id}`} className="px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center ${p.type === "income" ? "bg-green-100" : "bg-red-100"}`}>
                        {p.type === "income" ? <ArrowUpCircle size={14} className="text-green-600" /> : <ArrowDownCircle size={14} className="text-red-500" />}
                      </div>
                      <div>
                        <div className="text-sm font-medium">{p.type === "income" ? "Приход оплаты" : "Расход"}</div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(p.createdAt), "dd.MM.yyyy HH:mm")} {p.comment && `· ${p.comment}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className={`font-mono font-bold text-sm ${p.type === "income" ? "text-green-600" : "text-destructive"}`}>
                        {p.type === "income" ? "+" : "−"}{fmt(p.totalAmount)} ₽
                      </div>
                      {isAdmin && (
                        <button onClick={async () => { if (!confirm("Удалить оплату? Баланс счёта будет скорректирован.")) return; try { await deletePaymentMut.mutateAsync({ orderId: id, paymentId: p.id }); refetch(); toast({ title: "Оплата удалена" }); } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); } }} className="text-muted-foreground hover:text-destructive transition-colors" title="Удалить">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {/* Extras */}
                {(order.extras || []).map((e: any) => (
                  <div key={`extra-${e.id}`} className="px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center ${e.type === "income" ? "bg-green-100" : "bg-red-100"}`}>
                        {e.type === "income"
                          ? <ArrowUpCircle size={14} className="text-green-600" />
                          : <ArrowDownCircle size={14} className="text-red-500" />}
                      </div>
                      <div>
                        <div className="text-sm font-medium">{e.description}</div>
                        <div className="text-xs text-muted-foreground">{format(new Date(e.createdAt), "dd.MM.yyyy HH:mm")}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className={`font-mono font-bold text-sm ${e.type === "income" ? "text-green-600" : "text-destructive"}`}>
                        {e.type === "income" ? "+" : "−"}{fmt(e.amount)} ₽
                      </div>
                      {isAdmin && (
                        <button onClick={async () => { if (!confirm("Удалить доп. запись?")) return; try { await deleteExtraMut.mutateAsync({ orderId: id, extraId: e.id }); refetch(); toast({ title: "Запись удалена" }); } catch (ex: any) { toast({ title: "Ошибка", description: ex.message, variant: "destructive" }); } }} className="text-muted-foreground hover:text-destructive transition-colors" title="Удалить">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {/* Realizations */}
                {(order.realizations || []).map((r: any) => (
                  <div key={`real-${r.id}`} className="px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center">
                        <Send size={14} className="text-blue-600" />
                      </div>
                      <div>
                        <div className="text-sm font-medium font-mono">{r.number}</div>
                        <div className="text-xs text-muted-foreground">Реализация · {format(new Date(r.date || r.createdAt), "dd.MM.yyyy")}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="font-mono text-sm font-medium">{fmt(r.totalRevenue)} ₽</div>
                      {isAdmin && (
                        <button onClick={async () => { if (!confirm(`Удалить реализацию ${r.number}? Позиции вернутся в статус "ожидает", остатки будут восстановлены.`)) return; try { await deleteRealizationMut.mutateAsync({ orderId: id, realizationId: r.id }); refetch(); toast({ title: "Реализация удалена", description: "Остатки восстановлены" }); } catch (ex: any) { toast({ title: "Ошибка", description: ex.message, variant: "destructive" }); } }} className="text-muted-foreground hover:text-destructive transition-colors" title="Удалить">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {/* Returns */}
                {(order.returns || []).map((r: any) => (
                  <div key={`ret-${r.id}`} className="px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-red-100 flex items-center justify-center">
                        <RotateCcw size={14} className="text-red-500" />
                      </div>
                      <div>
                        <div className="text-sm font-medium font-mono">{r.number}</div>
                        <div className="text-xs text-muted-foreground">
                          Возврат · {format(new Date(r.date || r.createdAt), "dd.MM.yyyy")}
                          {r.reason && ` · ${r.reason}`}
                          {r.returnToStock ? " · На склад" : " · Без возврата на склад"}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="font-mono text-sm font-medium text-destructive">−{fmt(r.totalRefund)} ₽</div>
                      {isAdmin && (
                        <button onClick={async () => { if (!confirm(`Удалить возврат ${r.number}?${r.returnToStock ? " Товар будет списан со склада обратно." : ""}`)) return; try { await deleteReturnMut.mutateAsync({ orderId: id, returnId: r.id }); refetch(); toast({ title: "Возврат удалён" }); } catch (ex: any) { toast({ title: "Ошибка", description: ex.message, variant: "destructive" }); } }} className="text-muted-foreground hover:text-destructive transition-colors" title="Удалить">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {/* Supplier orders */}
                {(order.supplierOrders || []).map((so: any) => (
                  <div key={`so-${so.id}`} className="px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-orange-100 flex items-center justify-center">
                        <Package size={14} className="text-orange-600" />
                      </div>
                      <div>
                        <Link href="/supplier-orders" className="text-sm font-medium font-mono text-primary hover:underline">{so.number}</Link>
                        <div className="text-xs text-muted-foreground">Заказ поставщику · {so.status}</div>
                      </div>
                    </div>
                    <div className="font-mono text-sm text-muted-foreground">{fmt(so.totalCost)} ₽</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Comment */}
          {(order.comment || order.internalNote) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {order.comment && (
                <div className="border border-border rounded-xl p-4 bg-card shadow-sm">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Комментарий</h3>
                  <p className="text-sm">{order.comment}</p>
                </div>
              )}
              {order.internalNote && (
                <div className="border border-yellow-200 rounded-xl p-4 bg-yellow-50/50 shadow-sm dark:bg-yellow-950/20 dark:border-yellow-800">
                  <h3 className="text-xs font-semibold text-yellow-700 uppercase tracking-wider mb-2">Внутренняя заметка</h3>
                  <p className="text-sm">{order.internalNote}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right sidebar */}
        <div className="space-y-4">
          {/* Client card */}
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">Клиент</h3>
              <button onClick={openEditOrderModal} className="text-muted-foreground hover:text-primary transition-colors" title="Редактировать заказ">
                <Pencil size={13} />
              </button>
            </div>
            {order.clientName ? (
              <div>
                <Link href={`/clients/${order.clientId}`} className="font-semibold hover:underline text-primary">
                  {order.clientName}
                </Link>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {order.clientType === "retail" ? "Розница" : order.clientType === "wholesale" ? "Опт" : order.clientType === "online" ? "Интернет" : order.clientType}
                </div>
                {order.clientNoOrder && (
                  <div className="mt-2 text-xs font-medium text-red-600 bg-red-50 px-2 py-1 rounded">⛔ Не заказывать</div>
                )}
                {order.clientPrepaymentOnly && (
                  <div className="mt-1 text-xs font-medium text-yellow-700 bg-yellow-50 px-2 py-1 rounded">⚠ Только предоплата</div>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm italic">Без клиента</p>
            )}
          </div>

          {/* Financial summary */}
          <div className="border border-border rounded-xl p-5 bg-card shadow-sm">
            <h3 className="font-semibold mb-3 text-xs text-muted-foreground uppercase tracking-wider">Финансы</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Сумма заказа</span>
                <span className="font-mono font-medium">{fmt(order.totalRevenue)} ₽</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Себестоимость</span>
                <span className="font-mono text-muted-foreground">{fmt(order.totalCost)} ₽</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2">
                <span className="text-muted-foreground">Выручка (реал.)</span>
                <span className="font-mono">{fmt(profit.revenue)} ₽</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Себест. (реал.)</span>
                <span className="font-mono text-muted-foreground">{fmt(profit.cost)} ₽</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Вал. маржа</span>
                <span className={`font-mono font-medium ${profit.grossMargin >= 0 ? "text-green-600" : "text-destructive"}`}>
                  {fmt(profit.grossMargin)} ₽
                </span>
              </div>
              {profit.extraIncome > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Доп. доходы</span>
                  <span className="font-mono text-green-600">+{fmt(profit.extraIncome)} ₽</span>
                </div>
              )}
              {profit.extraExpense > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Доп. расходы</span>
                  <span className="font-mono text-destructive">−{fmt(profit.extraExpense)} ₽</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 font-semibold">
                <span>Чистая прибыль</span>
                <span className={`font-mono ${profit.netProfit >= 0 ? "text-green-600" : "text-destructive"}`}>
                  {fmt(profit.netProfit)} ₽
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2">
                <span className="text-muted-foreground">Оплачено</span>
                <span className="font-mono font-medium text-green-600">{fmt(order.totalPaid || 0)} ₽</span>
              </div>
              {debt > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Долг</span>
                  <span className="font-mono font-bold text-destructive">{fmt(debt)} ₽</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Modals ─────────────────────────────────────────────────────────── */}

      {/* Realize Modal */}
      {showRealizeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowRealizeModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Реализация товара</h2>
              <button onClick={() => setShowRealizeModal(false)}><X size={18} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Склад списания</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={realizeWarehouseId} onChange={e => setRealizeWarehouseId(e.target.value)}>
                  <option value="">Не списывать со склада</option>
                  {(warehouses || []).map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Позиции (пусто = все)</label>
                <div className="space-y-1 max-h-48 overflow-y-auto border border-border rounded-lg p-2">
                  {pendingItems.map((item: any) => (
                    <label key={item.id} className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-sm">
                      <input type="checkbox" checked={selectedRealizeItems.includes(item.id)}
                        onChange={e => setSelectedRealizeItems(prev => e.target.checked ? [...prev, item.id] : prev.filter(i => i !== item.id))} />
                      <span className="flex-1">{item.nameSnapshot}</span>
                      <span className="font-mono text-xs text-muted-foreground">{item.quantity} шт.</span>
                      <span className="font-mono text-xs">{fmt(Number(item.quantity) * Number(item.retailPrice))} ₽</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setShowRealizeModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleRealize} disabled={realizeMut.isPending}
                className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 font-medium">
                {realizeMut.isPending ? "Проведение..." : "Провести реализацию"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {showReturnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowReturnModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Оформление возврата</h2>
              <button onClick={() => setShowReturnModal(false)}><X size={18} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Позиции для возврата</label>
                <div className="space-y-1 max-h-40 overflow-y-auto border border-border rounded-lg p-2">
                  {realizedItems.length === 0 && <div className="text-sm text-muted-foreground px-2">Нет реализованных позиций</div>}
                  {realizedItems.map((item: any) => (
                    <label key={item.id} className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-sm">
                      <input type="checkbox" checked={selectedReturnItems.includes(item.id)}
                        onChange={e => setSelectedReturnItems(prev => e.target.checked ? [...prev, item.id] : prev.filter(i => i !== item.id))} />
                      <span className="flex-1">{item.nameSnapshot}</span>
                      <span className="font-mono text-xs">{fmt(Number(item.quantity) * Number(item.retailPrice))} ₽</span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Пусто = вернуть все реализованные</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Куда вернуть товар?</label>
                <div className="flex gap-3">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input type="radio" checked={returnToStock} onChange={() => setReturnToStock(true)} />
                    <span>Вернуть на склад</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input type="radio" checked={!returnToStock} onChange={() => setReturnToStock(false)} />
                    <span>Не возвращать (брак/поставщик)</span>
                  </label>
                </div>
              </div>
              {returnToStock && (
                <div>
                  <label className="block text-sm font-medium mb-1">Склад возврата</label>
                  <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                    value={returnWarehouseId} onChange={e => setReturnWarehouseId(e.target.value)}>
                    <option value="">Не указан</option>
                    {(warehouses || []).map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium mb-1">Причина возврата</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  placeholder="Укажите причину..."
                  value={returnReason} onChange={e => setReturnReason(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setShowReturnModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleReturn} disabled={returnMut.isPending || realizedItems.length === 0}
                className="px-4 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 font-medium">
                {returnMut.isPending ? "Оформление..." : "Оформить возврат"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowPayModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Принять оплату</h2>
              <button onClick={() => setShowPayModal(false)}><X size={18} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Сумма, ₽</label>
                <input type="number" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder="0.00" autoFocus />
                {debt > 0 && (
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-xs text-muted-foreground">Долг: {fmt(debt)} ₽</span>
                    <button className="text-xs text-primary" onClick={() => setPayAmount(String(debt))}>Принять полностью</button>
                  </div>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={mixedPay} onChange={e => setMixedPay(e.target.checked)} />
                Смешанная оплата (несколько счетов)
              </label>
              {!mixedPay ? (
                <div>
                  <label className="block text-sm font-medium mb-1">Счёт</label>
                  <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                    value={payAccountId} onChange={e => setPayAccountId(e.target.value)}>
                    <option value="">Не указан</option>
                    {(accounts || []).map((a: any) => (
                      <option key={a.id} value={a.id}>{a.name} ({ACCOUNT_TYPE[a.type] || a.type})</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-2">
                  {payItems.map((pi, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <select className="flex-1 border border-border rounded-lg px-2 py-1.5 text-sm bg-background"
                        value={pi.accountId} onChange={e => setPayItems(prev => prev.map((p, i) => i === idx ? { ...p, accountId: e.target.value } : p))}>
                        <option value="">Счёт</option>
                        {(accounts || []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                      <input type="number" className="w-28 border border-border rounded-lg px-2 py-1.5 text-sm bg-background"
                        placeholder="Сумма" value={pi.amount}
                        onChange={e => setPayItems(prev => prev.map((p, i) => i === idx ? { ...p, amount: e.target.value } : p))} />
                      {idx > 0 && <button onClick={() => setPayItems(prev => prev.filter((_, i) => i !== idx))}><X size={14} /></button>}
                    </div>
                  ))}
                  <button className="text-xs text-primary" onClick={() => setPayItems(prev => [...prev, { accountId: "", amount: "" }])}>
                    + Добавить способ оплаты
                  </button>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium mb-1">Комментарий</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={payComment} onChange={e => setPayComment(e.target.value)} placeholder="Необязательно" />
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setShowPayModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handlePayment} disabled={!payAmount || addPaymentMut.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                {addPaymentMut.isPending ? "Сохранение..." : "Принять"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extra Modal */}
      {showExtraModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowExtraModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Доп. доход / расход</h2>
              <button onClick={() => setShowExtraModal(false)}><X size={18} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-3">
              <div className="flex gap-2">
                <button onClick={() => setExtraType("income")}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${extraType === "income" ? "bg-green-600 text-white border-green-600" : "border-border hover:bg-muted"}`}>
                  <ArrowUpCircle size={14} className="inline mr-1" /> Доход
                </button>
                <button onClick={() => setExtraType("expense")}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${extraType === "expense" ? "bg-red-500 text-white border-red-500" : "border-border hover:bg-muted"}`}>
                  <ArrowDownCircle size={14} className="inline mr-1" /> Расход
                </button>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Сумма, ₽</label>
                <input type="number" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={extraAmount} onChange={e => setExtraAmount(e.target.value)} placeholder="0.00" autoFocus />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Описание</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={extraDescription} onChange={e => setExtraDescription(e.target.value)}
                  placeholder={extraType === "income" ? "Доп. услуга, бонус..." : "Доставка, упаковка..."} />
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setShowExtraModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleAddExtra} disabled={addExtraMut.isPending}
                className={`px-4 py-2 text-sm text-white rounded-lg disabled:opacity-50 font-medium ${extraType === "income" ? "bg-green-600 hover:bg-green-700" : "bg-red-500 hover:bg-red-600"}`}>
                {addExtraMut.isPending ? "Добавление..." : "Добавить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Supplier Order Modal */}
      {showSupplierOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowSupplierOrderModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Создать заказ поставщику</h2>
              <button onClick={() => setShowSupplierOrderModal(false)}><X size={18} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Поставщик</label>
                <div className="flex gap-1.5 items-center">
                  <select className="flex-1 border border-border rounded-lg px-3 py-2 text-sm bg-background"
                    value={supplierOrderSupplierId} onChange={e => setSupplierOrderSupplierId(e.target.value)}>
                    <option value="">Не выбран</option>
                    {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <QuickCreateSupplier onCreated={s => setSupplierOrderSupplierId(String(s.id))} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Позиции и закупочные цены</label>
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="grid grid-cols-[auto_1fr_auto_auto] gap-0 text-xs text-muted-foreground bg-muted/50 px-2 py-1.5 border-b border-border">
                    <span className="w-5" />
                    <span>Товар</span>
                    <span className="text-right pr-2">Кол-во</span>
                    <span className="w-28 text-right">Закуп. цена</span>
                  </div>
                  <div className="divide-y divide-border max-h-52 overflow-y-auto">
                    {(order.items || []).filter((i: any) => i.status === "pending").map((item: any) => {
                      const isChecked = supplierOrderItems.includes(item.id);
                      const isAllSelected = supplierOrderItems.length === 0;
                      const active = isAllSelected || isChecked;
                      return (
                        <div key={item.id} className={`grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 px-2 py-2 ${active ? "" : "opacity-50"}`}>
                          <input type="checkbox" className="w-4 h-4" checked={isChecked}
                            onChange={e => setSupplierOrderItems(prev => e.target.checked ? [...prev, item.id] : prev.filter(i => i !== item.id))} />
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{item.nameSnapshot}</div>
                            {item.articleSnapshot && <div className="font-mono text-xs text-muted-foreground">{item.articleSnapshot}</div>}
                          </div>
                          <span className="font-mono text-sm text-muted-foreground pr-2 whitespace-nowrap">{item.quantity} шт.</span>
                          <div className="w-28 flex items-center gap-1">
                            <input
                              type="number" min="0" step="0.01"
                              className="w-full border border-border rounded px-2 py-1 text-sm bg-background font-mono text-right"
                              placeholder="0.00"
                              value={supplierOrderCostPrices[item.id] ?? ""}
                              onChange={e => setSupplierOrderCostPrices(prev => ({ ...prev, [item.id]: e.target.value }))}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Оставьте все флажки снятыми — будут включены все позиции</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Комментарий</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={supplierOrderComment} onChange={e => setSupplierOrderComment(e.target.value)} placeholder="Необязательно" />
              </div>
            </div>
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setShowSupplierOrderModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleCreateSupplierOrder} disabled={createSupplierOrderMut.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 font-medium">
                {createSupplierOrderMut.isPending ? "Создание..." : "Создать заказ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Order Modal ─────────────────────────────────────── */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowDeleteModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
                  <Trash2 size={16} className="text-red-600" />
                </div>
                <div>
                  <h2 className="font-bold text-base">Удаление заказа</h2>
                  <p className="text-xs text-muted-foreground font-mono">#{order.number}</p>
                </div>
              </div>
              <button onClick={() => setShowDeleteModal(false)}><X size={18} className="text-muted-foreground" /></button>
            </div>
            <div className="px-6 py-5 space-y-5">
              <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 dark:bg-red-950/30 dark:border-red-800">
                <AlertTriangle size={16} className="text-red-600 shrink-0 mt-0.5" />
                <p className="text-sm text-red-700 dark:text-red-400">Это действие необратимо. Удалённые данные невозможно восстановить.</p>
              </div>
              {/* Linked docs summary from already loaded order */}
              {(() => {
                const docs = {
                  payments: order.payments ?? [],
                  extras: order.extras ?? [],
                  realizations: order.realizations ?? [],
                  returns: order.returns ?? [],
                  supplierOrders: order.supplierOrders ?? [],
                };
                const hasAny = docs.payments.length + docs.extras.length + docs.realizations.length + docs.returns.length + docs.supplierOrders.length > 0;
                return (
                  <>
                    {hasAny ? (
                      <div>
                        <p className="text-sm font-semibold mb-3">Связанные документы этого заказа:</p>
                        <div className="space-y-1.5 border border-border rounded-xl overflow-hidden">
                          {docs.payments.length > 0 && (
                            <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30">
                              <CreditCard size={14} className="text-green-600 shrink-0" />
                              <span className="text-sm flex-1">Платежи</span>
                              <span className="text-sm font-semibold text-green-600">{docs.payments.length} шт.</span>
                            </div>
                          )}
                          {docs.extras.length > 0 && (
                            <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-t border-border">
                              <ArrowDownCircle size={14} className="text-orange-500 shrink-0" />
                              <span className="text-sm flex-1">Доп. доходы / расходы</span>
                              <span className="text-sm font-semibold text-orange-500">{docs.extras.length} шт.</span>
                            </div>
                          )}
                          {docs.realizations.length > 0 && (
                            <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-t border-border">
                              <Send size={14} className="text-blue-600 shrink-0" />
                              <span className="text-sm flex-1">Реализации (движения склада будут отменены)</span>
                              <span className="text-sm font-semibold text-blue-600">{docs.realizations.length} шт.</span>
                            </div>
                          )}
                          {docs.returns.length > 0 && (
                            <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-t border-border">
                              <RotateCcw size={14} className="text-red-500 shrink-0" />
                              <span className="text-sm flex-1">Возвраты</span>
                              <span className="text-sm font-semibold text-red-500">{docs.returns.length} шт.</span>
                            </div>
                          )}
                          {docs.supplierOrders.length > 0 && (
                            <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-t border-border">
                              <Package size={14} className="text-orange-600 shrink-0" />
                              <span className="text-sm flex-1">Заказы поставщику</span>
                              <span className="text-sm font-semibold text-orange-600">{docs.supplierOrders.length} шт.</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/30 rounded-xl px-4 py-3">
                        <FileText size={14} />
                        У этого заказа нет связанных документов
                      </div>
                    )}
                    <div className="space-y-2">
                      <p className="text-sm font-semibold">Что удалить?</p>
                      <label className="flex items-start gap-3 p-3 border border-border rounded-xl cursor-pointer hover:bg-muted/30 transition-colors">
                        <input type="radio" name="del-cascade" checked={!deleteCascade}
                          onChange={() => setDeleteCascade(false)} className="mt-0.5" />
                        <div>
                          <div className="text-sm font-medium">Только заказ и его позиции</div>
                          <div className="text-xs text-muted-foreground mt-0.5">Связанные документы останутся в системе</div>
                        </div>
                      </label>
                      <label className={`flex items-start gap-3 p-3 border rounded-xl cursor-pointer transition-colors ${!hasAny ? "opacity-40 pointer-events-none border-border" : "border-red-200 hover:bg-red-50/50 dark:border-red-800 dark:hover:bg-red-950/20"}`}>
                        <input type="radio" name="del-cascade" checked={deleteCascade}
                          onChange={() => setDeleteCascade(true)} className="mt-0.5" disabled={!hasAny} />
                        <div>
                          <div className="text-sm font-medium text-red-700 dark:text-red-400">Заказ и все связанные документы</div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {hasAny ? "Все платежи, реализации, возвраты и заказы поставщику будут удалены. Складские движения будут отменены." : "Нет связанных документов"}
                          </div>
                        </div>
                      </label>
                    </div>
                  </>
                );
              })()}
            </div>
            <div className="flex gap-3 px-6 py-4 border-t border-border justify-end">
              <button onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted font-medium">
                Отмена
              </button>
              <button
                onClick={async () => {
                  try {
                    await deleteOrderMut.mutateAsync({ id: order.id, cascade: deleteCascade });
                    setShowDeleteModal(false);
                    toast({ title: `Заказ #${order.number} удалён` });
                    navigate("/orders");
                  } catch (e: any) {
                    toast({ title: "Ошибка удаления", description: e.message, variant: "destructive" });
                  }
                }}
                disabled={deleteOrderMut.isPending}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 font-medium flex items-center gap-2"
              >
                <Trash2 size={14} />
                {deleteOrderMut.isPending ? "Удаление..." : deleteCascade ? "Удалить заказ и документы" : "Удалить заказ"}
              </button>
            </div>
          </div>
        </div>
      )}
      {showRequestDelete && order && (
        <RequestDeleteModal
          entityType="order"
          entityId={order.id}
          entityDescription={`Заказ #${order.number}`}
          onClose={() => setShowRequestDelete(false)}
        />
      )}

      {/* Edit Order Modal */}
      {showEditOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowEditOrderModal(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold">Редактировать заказ</h2>
              <button onClick={() => setShowEditOrderModal(false)}><X size={18} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Клиент</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={editOrderForm.clientId}
                  onChange={e => setEditOrderForm(p => ({ ...p, clientId: e.target.value }))}>
                  <option value="">— Без клиента —</option>
                  {clients.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                {(order.realizations?.length || 0) > 0 && (
                  <p className="text-xs text-yellow-600 mt-1">⚠ По заказу уже есть реализации. Смена клиента не отменяет связанные документы.</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Ответственный менеджер</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background"
                  value={editOrderForm.managerId}
                  onChange={e => setEditOrderForm(p => ({ ...p, managerId: e.target.value }))}>
                  <option value="">— Не назначен —</option>
                  {(Array.isArray(users) ? users : []).map((u: any) => (
                    <option key={u.id} value={u.id}>{u.name || u.email}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Комментарий</label>
                <textarea className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none" rows={2}
                  placeholder="Комментарий к заказу..."
                  value={editOrderForm.comment}
                  onChange={e => setEditOrderForm(p => ({ ...p, comment: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Внутренняя заметка</label>
                <textarea className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none border-yellow-300 focus:border-yellow-500" rows={2}
                  placeholder="Видна только сотрудникам..."
                  value={editOrderForm.internalNote}
                  onChange={e => setEditOrderForm(p => ({ ...p, internalNote: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-2 justify-end mt-6">
              <button onClick={() => setShowEditOrderModal(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleSaveOrderHeader} disabled={updateMut.isPending}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50">
                {updateMut.isPending ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateProductModal
        open={showCreateProduct}
        onClose={() => setShowCreateProduct(false)}
        onCreated={async (product) => {
          try {
            await addItemMut.mutateAsync({
              orderId: id,
              data: {
                nameSnapshot: product.name,
                articleSnapshot: (product as any).article || "",
                brandSnapshot: (product as any).brand || "",
                quantity: "1",
                retailPrice: product.retailPrice || "0",
                costPrice: product.costPrice || "0",
              },
            });
            refetch();
            toast({ title: `«${product.name}» создан и добавлен в заказ` });
          } catch (e: any) {
            toast({ title: "Товар создан, но не добавлен в заказ", description: e.message, variant: "destructive" });
          }
        }}
      />
    </div>
  );
}
