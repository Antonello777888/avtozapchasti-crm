import { useState } from "react";
import { Link } from "wouter";
import { useStock, useWarehouses } from "@/lib/api";
import { Box, Search } from "lucide-react";

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function StockPage() {
  const [warehouseId, setWarehouseId] = useState("");
  const [search, setSearch] = useState("");
  const { data: stock, isLoading } = useStock({ warehouseId: warehouseId || undefined });
  const { data: warehouses } = useWarehouses();

  const filtered = (stock || []).filter((s: any) => {
    if (!search) return true;
    const p = s.product;
    return p?.name?.toLowerCase().includes(search.toLowerCase()) || p?.article?.toLowerCase().includes(search.toLowerCase()) || p?.brand?.toLowerCase().includes(search.toLowerCase());
  });

  const totalCostValue = filtered.reduce((sum: number, s: any) => sum + Number(s.quantity) * Number(s.product?.costPrice || 0), 0);
  const totalRetailValue = filtered.reduce((sum: number, s: any) => sum + Number(s.quantity) * Number(s.product?.retailPrice || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Остатки на складе</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {filtered.length} позиций · Сумма по себест.: {fmt(totalCostValue)} ₽ · По розн.: {fmt(totalRetailValue)} ₽
        </p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background" placeholder="Артикул, бренд, название..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="px-3 py-2 text-sm border border-border rounded-lg bg-background" value={warehouseId} onChange={e => setWarehouseId(e.target.value)}>
          <option value="">Все склады</option>
          {(warehouses || []).map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </div>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Артикул</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Бренд</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Название</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Склад</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Кол-во</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Рез.</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Сумма (себ.)</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Сумма (розн.)</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>}
            {!isLoading && filtered.length === 0 && (
              <tr><td colSpan={8} className="text-center py-16">
                <Box size={40} className="mx-auto opacity-20 mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">Остатков нет</p>
              </td></tr>
            )}
            {filtered.map((s: any, idx: number) => {
              const p = s.product;
              const qty = Number(s.quantity);
              const costVal = qty * Number(p?.costPrice || 0);
              const retailVal = qty * Number(p?.retailPrice || 0);
              const isLow = qty <= 2;
              return (
                <tr key={idx} className={`border-b border-border last:border-0 hover:bg-muted/30 cursor-pointer group ${isLow ? "bg-red-50/30 dark:bg-red-950/10" : ""}`}>
                  <td className="px-4 py-3 font-mono text-xs">{p?.article || "—"}</td>
                  <td className="px-4 py-3">{p?.brand || "—"}</td>
                  <td className="px-4 py-3 font-medium">
                    {p?.id ? (
                      <Link href={`/warehouse/products/${p.id}`} className="hover:text-primary hover:underline">{p.name}</Link>
                    ) : p?.name}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{s.warehouseName || "—"}</td>
                  <td className={`px-4 py-3 text-right font-mono font-bold ${isLow ? "text-destructive" : ""}`}>
                    {qty} {p?.unitName || "шт"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-muted-foreground">{s.reserved || 0}</td>
                  <td className="px-4 py-3 text-right font-mono text-muted-foreground">{fmt(costVal)} ₽</td>
                  <td className="px-4 py-3 text-right font-mono">{fmt(retailVal)} ₽</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
