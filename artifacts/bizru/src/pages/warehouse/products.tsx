import { useState } from "react";
import { useProducts, useCreateProduct, useUpdateProduct, useDeleteProduct, useUnits, useMe } from "@/lib/api";
import { Plus, Search, Edit2, Trash2, Package, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { RequestDeleteModal } from "@/components/RequestDeleteModal";

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<"none" | "create" | "edit">("none");
  const [editProduct, setEditProduct] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [form, setForm] = useState({ article: "", brand: "", name: "", unitId: "", description: "", retailPrice: "", costPrice: "" });
  const { toast } = useToast();

  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data, isLoading, refetch } = useProducts({ search: search || undefined });
  const { data: units } = useUnits();
  const createMut = useCreateProduct();
  const updateMut = useUpdateProduct();
  const deleteMut = useDeleteProduct();

  const products = data?.data ?? [];
  const total = data?.total ?? 0;

  function openCreate() {
    setForm({ article: "", brand: "", name: "", unitId: (units?.[0]?.id || ""), description: "", retailPrice: "", costPrice: "" });
    setModal("create");
  }
  function openEdit(p: any) {
    setEditProduct(p);
    setForm({ article: p.article || "", brand: p.brand || "", name: p.name, unitId: String(p.unitId || ""), description: p.description || "", retailPrice: String(p.retailPrice || ""), costPrice: String(p.costPrice || "") });
    setModal("edit");
  }

  async function handleSubmit() {
    try {
      const d = { ...form, unitId: form.unitId ? parseInt(form.unitId) : null };
      if (modal === "create") { await createMut.mutateAsync(d); toast({ title: "Товар добавлен" }); }
      else { await updateMut.mutateAsync({ id: editProduct.id, data: d }); toast({ title: "Товар обновлён" }); }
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

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Товары</h1>
          <p className="text-sm text-muted-foreground mt-1">Всего: {total}</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 text-sm font-medium">
          <Plus size={16} /> Добавить товар
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background" placeholder="Артикул, бренд или название..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Артикул</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Бренд</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Название</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Ед.</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Цена прод.</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Себест.</th>
              <th className="w-20 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>}
            {!isLoading && products.length === 0 && (
              <tr><td colSpan={7} className="text-center py-16">
                <Package size={40} className="mx-auto opacity-20 mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">Товаров нет</p>
              </td></tr>
            )}
            {products.map((p: any) => (
              <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                <td className="px-4 py-3 font-mono text-xs">{p.article || "—"}</td>
                <td className="px-4 py-3 font-medium">{p.brand || "—"}</td>
                <td className="px-4 py-3">{p.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{p.unitName || "шт"}</td>
                <td className="px-4 py-3 text-right font-mono">{p.retailPrice ? `${fmt(p.retailPrice)} ₽` : "—"}</td>
                <td className="px-4 py-3 text-right font-mono text-muted-foreground">{p.costPrice ? `${fmt(p.costPrice)} ₽` : "—"}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1.5 justify-end">
                    <button onClick={() => openEdit(p)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg"><Edit2 size={14} /></button>
                    <button onClick={() => setDeleteTarget({ id: p.id, name: p.name })} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal !== "none" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal("none")} />
          <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border"><h2 className="text-lg font-bold">{modal === "create" ? "Новый товар" : "Редактировать товар"}</h2></div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-medium mb-1">Артикул</label>
                  <input className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background font-mono" value={form.article} onChange={e => setForm(p => ({ ...p, article: e.target.value }))} placeholder="FI-001-045" /></div>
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
      {deleteTarget && (isAdmin ? (
        <DeleteConfirmModal
          entityType="product"
          entityId={deleteTarget.id}
          entityName={deleteTarget.name}
          isDeleting={deleteMut.isPending}
          onClose={() => setDeleteTarget(null)}
          onDelete={handleConfirmDelete}
        />
      ) : (
        <RequestDeleteModal
          entityType="product"
          entityId={deleteTarget.id}
          entityDescription={deleteTarget.name}
          onClose={() => setDeleteTarget(null)}
        />
      ))}
    </div>
  );
}
