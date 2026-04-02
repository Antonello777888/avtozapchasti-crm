import { useRef, useState } from "react";
import { Link } from "wouter";
import { useProducts, useCreateProduct, useUpdateProduct, useDeleteProduct, useUnits, useWarehouses, useMe, useBulkDeleteProducts, downloadProductTemplate, exportProducts, importProducts } from "@/lib/api";
import { Plus, Search, Edit2, Trash2, Package, CheckSquare, Square, X, Download, Upload, FileDown, Warehouse, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";
import { SortableHeader, ResetSortButton, SortState, nextSort, sortItems } from "@/components/SortableHeader";

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortState>({ key: null, dir: null });
  const [modal, setModal] = useState<"none" | "create" | "edit">("none");
  const [editProduct, setEditProduct] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [requestDeleteTarget, setRequestDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [form, setForm] = useState({ article: "", brand: "", name: "", unitId: "", description: "", retailPrice: "", costPrice: "" });
  const [receiveWh, setReceiveWh] = useState({ enabled: false, warehouseId: "", quantity: "", costPrice: "" });
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useProducts({ search: search || undefined });
  const { data: units } = useUnits();
  const { data: warehousesData } = useWarehouses();
  const warehouses: any[] = Array.isArray(warehousesData) ? warehousesData : (warehousesData?.data ?? []);
  const createMut = useCreateProduct();
  const updateMut = useUpdateProduct();
  const deleteMut = useDeleteProduct();
  const bulkDeleteMut = useBulkDeleteProducts();

  const productsRaw = data?.data ?? [];
  const total = data?.total ?? 0;

  const onSort = (key: string) => setSort(prev => nextSort(prev, key));
  const products = sortItems(productsRaw, sort, (p: any, key) => {
    switch (key) {
      case "article": return p.article ?? "";
      case "brand": return p.brand ?? "";
      case "name": return p.name ?? "";
      case "unit": return p.unitName ?? "";
      case "retailPrice": return Number(p.retailPrice || 0);
      case "costPrice": return Number(p.costPrice || 0);
      case "stock": return Number(p.stockQuantity || 0);
      case "orders": return Number(p.ordersQuantity || 0);
      case "markup": {
        const cost = Number(p.costPrice || 0);
        const retail = Number(p.retailPrice || 0);
        return cost > 0 ? ((retail - cost) / cost) * 100 : 0;
      }
      default: return "";
    }
  });

  const allSelected = productsRaw.length > 0 && productsRaw.every((p: any) => selected.has(p.id));
  const someSelected = selected.size > 0;

  function toggleSelect(id: number) {
    setSelected(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }
  function toggleAll() {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(products.map((p: any) => p.id)));
  }
  function clearSelection() { setSelected(new Set()); }

  function openCreate() {
    const defUnit = (units as any[])?.find((u: any) => u.isDefault) ?? (units as any[])?.[0];
    setForm({ article: "", brand: "", name: "", unitId: String(defUnit?.id || ""), description: "", retailPrice: "", costPrice: "" });
    setReceiveWh({ enabled: false, warehouseId: String(warehouses[0]?.id || ""), quantity: "", costPrice: "" });
    setModal("create");
  }
  function openEdit(p: any) {
    setEditProduct(p);
    setForm({ article: p.article || "", brand: p.brand || "", name: p.name, unitId: String(p.unitId || ""), description: p.description || "", retailPrice: String(p.retailPrice || ""), costPrice: String(p.costPrice || "") });
    setModal("edit");
  }

  async function handleSubmit() {
    try {
      const d: any = { ...form, unitId: form.unitId ? parseInt(form.unitId) : null };
      if (modal === "create") {
        if (receiveWh.enabled && receiveWh.warehouseId && receiveWh.quantity) {
          d.receiveToWarehouse = true;
          d.receiveWarehouseId = parseInt(receiveWh.warehouseId);
          d.receiveQuantity = parseFloat(receiveWh.quantity);
          if (receiveWh.costPrice) d.receiveCostPrice = parseFloat(receiveWh.costPrice);
        }
        await createMut.mutateAsync(d);
        toast({ title: "Товар добавлен" + (receiveWh.enabled && receiveWh.quantity ? ` и оприходован (${receiveWh.quantity} шт)` : "") });
      } else {
        await updateMut.mutateAsync({ id: editProduct.id, data: d });
        toast({ title: "Товар обновлён" });
      }
      refetch(); setModal("none");
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleConfirmDelete(cascade: boolean) {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync({ id: deleteTarget.id });
      refetch();
      toast({ title: "Товар удалён" });
      setDeleteTarget(null);
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleBulkDelete() {
    try {
      const ids = Array.from(selected);
      await bulkDeleteMut.mutateAsync(ids);
      toast({ title: `Удалено товаров: ${ids.length}` });
      setSelected(new Set());
      setBulkDeleteConfirm(false);
      refetch();
    } catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleExport() {
    setExporting(true);
    try { await exportProducts(); toast({ title: "Экспорт выполнен" }); }
    catch (e: any) { toast({ title: "Ошибка экспорта", description: e.message, variant: "destructive" }); }
    finally { setExporting(false); }
  }

  async function handleTemplate() {
    try { await downloadProductTemplate(); }
    catch (e: any) { toast({ title: "Ошибка", description: e.message, variant: "destructive" }); }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const result = await importProducts(file);
      toast({ title: `Импортировано: ${result.created} товаров${result.skipped ? `, пропущено: ${result.skipped}` : ""}` });
      refetch();
    } catch (e: any) { toast({ title: "Ошибка импорта", description: e.message, variant: "destructive" }); }
    finally { setImporting(false); if (fileInputRef.current) fileInputRef.current.value = ""; }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Товары</h1>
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
            <Plus size={16} /> Добавить товар
          </button>
        </div>
      </div>

      <div className="flex gap-3 items-center flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background" placeholder="Артикул, бренд или название..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <ResetSortButton sort={sort} onReset={() => setSort({ key: null, dir: null })} />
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

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="px-4 py-3 w-10 text-muted-foreground">
                <button onClick={toggleAll} className="text-muted-foreground hover:text-foreground">
                  {allSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
                </button>
              </th>
              <SortableHeader label="Артикул" sortKey="article" sort={sort} onSort={onSort} />
              <SortableHeader label="Бренд" sortKey="brand" sort={sort} onSort={onSort} />
              <SortableHeader label="Название" sortKey="name" sort={sort} onSort={onSort} />
              <SortableHeader label="Ед." sortKey="unit" sort={sort} onSort={onSort} />
              <SortableHeader label="Цена прод." sortKey="retailPrice" sort={sort} onSort={onSort} align="right" />
              <SortableHeader label="Себест." sortKey="costPrice" sort={sort} onSort={onSort} align="right" />
              <SortableHeader label="На складе" sortKey="stock" sort={sort} onSort={onSort} align="right" />
              <SortableHeader label="В заказах" sortKey="orders" sort={sort} onSort={onSort} align="right" />
              <SortableHeader label="Наценка" sortKey="markup" sort={sort} onSort={onSort} align="right" />
              <th className="w-24 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={11} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>}
            {!isLoading && products.length === 0 && (
              <tr><td colSpan={11} className="text-center py-16">
                <Package size={40} className="mx-auto opacity-20 mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">Товаров нет</p>
              </td></tr>
            )}
            {products.map((p: any) => {
              const isSelected = selected.has(p.id);
              return (
                <tr key={p.id} className={`border-b border-border last:border-0 transition-colors ${isSelected ? "bg-primary/5" : "hover:bg-muted/20"}`}>
                  <td className="px-4 py-3">
                    <button onClick={() => toggleSelect(p.id)} className="text-muted-foreground hover:text-foreground">
                      {isSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{p.article || "—"}</td>
                  <td className="px-4 py-3 font-medium">{p.brand || "—"}</td>
                  <td className="px-4 py-3">
                    <Link href={`/warehouse/products/${p.id}`} className="font-medium hover:text-primary hover:underline cursor-pointer">{p.name}</Link>
                    {p.importedAt && <span className="ml-2 text-xs px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">Импорт</span>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{p.unitName || "шт"}</td>
                  <td className="px-4 py-3 text-right font-mono">{p.retailPrice ? `${fmt(p.retailPrice)} ₽` : "—"}</td>
                  <td className="px-4 py-3 text-right font-mono text-muted-foreground">{p.costPrice ? `${fmt(p.costPrice)} ₽` : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    {p.totalStock > 0
                      ? <span className="font-mono text-green-600 font-medium">{Number(p.totalStock).toLocaleString("ru-RU", { maximumFractionDigits: 3 })}</span>
                      : <span className="font-mono text-red-500">0</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.inOrders > 0
                      ? <span className="font-mono text-amber-600 font-medium">{Number(p.inOrders).toLocaleString("ru-RU", { maximumFractionDigits: 3 })}</span>
                      : <span className="text-muted-foreground font-mono">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.markup != null
                      ? <span className={`font-mono font-medium ${Number(p.markup) >= 0 ? "text-emerald-600" : "text-red-500"}`}>{Number(p.markup).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}%</span>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5 justify-end">
                      <button onClick={() => openEdit(p)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg"><Edit2 size={14} /></button>
                      {isAdmin
                        ? <button onClick={() => setDeleteTarget({ id: p.id, name: p.name })} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg" title="Удалить"><Trash2 size={14} /></button>
                        : <button onClick={() => setRequestDeleteTarget({ id: p.id, name: p.name })} className="p-1.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 rounded-lg" title="Запросить удаление"><Send size={14} /></button>
                      }
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bulk delete confirmation */}
      {bulkDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setBulkDeleteConfirm(false)} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-bold text-destructive">Удалить {selected.size} товаров?</h2>
            <p className="text-sm text-muted-foreground">Все выбранные товары будут перемещены в корзину. Действие можно отменить в течение 30 дней.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setBulkDeleteConfirm(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted">Отмена</button>
              <button onClick={handleBulkDelete} disabled={bulkDeleteMut.isPending} className="px-4 py-2 text-sm bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 disabled:opacity-50">
                {bulkDeleteMut.isPending ? "Удаление..." : "Удалить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal !== "none" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border"><h2 className="text-lg font-bold">{modal === "create" ? "Новый товар" : "Редактировать товар"}</h2></div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-medium mb-1">Артикул</label>
                  <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background font-mono" value={form.article} onChange={e => setForm(p => ({ ...p, article: e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase() }))} placeholder="FI001045" /></div>
                <div><label className="block text-sm font-medium mb-1">Бренд</label>
                  <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.brand} onChange={e => setForm(p => ({ ...p, brand: e.target.value }))} placeholder="Bosch" /></div>
              </div>
              <div><label className="block text-sm font-medium mb-1">Название *</label>
                <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Фильтр масляный" /></div>
              <div><label className="block text-sm font-medium mb-1">Единица измерения</label>
                <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.unitId} onChange={e => setForm(p => ({ ...p, unitId: e.target.value }))}>
                  <option value="">Выберите</option>
                  {(units || []).map((u: any) => <option key={u.id} value={u.id}>{u.name} ({u.shortName})</option>)}
                </select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-medium mb-1">Цена продажи, ₽</label>
                  <input type="number" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.retailPrice} onChange={e => setForm(p => ({ ...p, retailPrice: e.target.value }))} placeholder="0.00" /></div>
                <div><label className="block text-sm font-medium mb-1">Себестоимость, ₽</label>
                  <input type="number" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={form.costPrice} onChange={e => setForm(p => ({ ...p, costPrice: e.target.value }))} placeholder="0.00" /></div>
              </div>
              <div><label className="block text-sm font-medium mb-1">Описание</label>
                <textarea className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none" rows={2} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} /></div>

              {modal === "create" && (
                <div className="border border-border rounded-xl overflow-hidden">
                  <button type="button" onClick={() => setReceiveWh(p => ({ ...p, enabled: !p.enabled, warehouseId: p.warehouseId || String(warehouses[0]?.id || "") }))}
                    className="w-full flex items-center gap-3 px-4 py-3 bg-muted/50 hover:bg-muted/80 text-sm font-medium transition-colors">
                    <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${receiveWh.enabled ? "bg-primary border-primary" : "border-border"}`}>
                      {receiveWh.enabled && <svg className="w-3 h-3 text-primary-foreground" fill="none" viewBox="0 0 12 12"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                    </div>
                    <Warehouse size={14} className="text-muted-foreground" />
                    Оприходовать на склад
                  </button>
                  {receiveWh.enabled && (
                    <div className="p-4 space-y-3 border-t border-border bg-background">
                      <div>
                        <label className="block text-xs font-medium mb-1 text-muted-foreground">Склад</label>
                        <select className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={receiveWh.warehouseId} onChange={e => setReceiveWh(p => ({ ...p, warehouseId: e.target.value }))}>
                          <option value="">— Выберите склад —</option>
                          {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium mb-1 text-muted-foreground">Количество *</label>
                          <input type="number" min="0" step="0.01" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={receiveWh.quantity} onChange={e => setReceiveWh(p => ({ ...p, quantity: e.target.value }))} placeholder="0" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1 text-muted-foreground">Себестоимость</label>
                          <input type="number" min="0" step="0.01" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background" value={receiveWh.costPrice} onChange={e => setReceiveWh(p => ({ ...p, costPrice: e.target.value }))} placeholder="0.00" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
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
          entityType="product"
          entityId={deleteTarget.id}
          entityName={deleteTarget.name}
          isDeleting={deleteMut.isPending}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleConfirmDelete}
        />
      )}
      {requestDeleteTarget && (
        <RequestDeleteModal
          entityType="product"
          entityId={requestDeleteTarget.id}
          entityDescription={`Товар: ${requestDeleteTarget.name}`}
          onClose={() => setRequestDeleteTarget(null)}
        />
      )}
    </div>
  );
}
