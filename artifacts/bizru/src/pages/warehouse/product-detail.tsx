import { useParams, Link } from "wouter";
import { useProduct } from "@/lib/api";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowLeft, Package, Box, ShoppingCart, FileText, ArrowRightLeft, AlertCircle } from "lucide-react";

const fmt = (n: any) => Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MOVEMENT_TYPE: Record<string, { label: string; color: string }> = {
  receipt: { label: "Приёмка", color: "text-emerald-700 bg-emerald-100" },
  shipment: { label: "Отгрузка", color: "text-blue-700 bg-blue-100" },
  write_off: { label: "Списание", color: "text-red-700 bg-red-100" },
  transfer: { label: "Перемещение", color: "text-purple-700 bg-purple-100" },
  return: { label: "Возврат", color: "text-orange-700 bg-orange-100" },
};

const ORDER_STATUS: Record<string, string> = {
  new: "Новый", in_progress: "В работе", ready: "Готов", done: "Выдан", cancelled: "Отменён",
};

const RECEIPT_STATUS: Record<string, string> = {
  draft: "Черновик", posted: "Проведён", cancelled: "Отменён",
};

export default function ProductDetail() {
  const params = useParams<{ id: string }>();
  const { data: product, isLoading, error } = useProduct(params.id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Загрузка...</div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <AlertCircle size={40} className="text-destructive opacity-60" />
        <p className="text-muted-foreground">Товар не найден</p>
        <Link href="/warehouse/products" className="text-sm text-primary hover:underline">← Назад к товарам</Link>
      </div>
    );
  }

  const totalStock = (product.stockLevels || []).reduce((s: number, l: any) => s + Number(l.quantity || 0), 0);

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/warehouse/products" className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">{product.name}</h1>
            {product.importedAt && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">Импорт</span>
            )}
          </div>
          {product.article && (
            <p className="text-sm text-muted-foreground font-mono">{product.article} {product.brand ? `· ${product.brand}` : ""}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Характеристики */}
        <div className="lg:col-span-2 space-y-6">
          <div className="border border-border rounded-xl bg-card shadow-sm">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Package size={16} className="text-muted-foreground" /> Характеристики
              </h2>
            </div>
            <div className="p-5 grid grid-cols-2 gap-4">
              {[
                { label: "Артикул", value: product.article || "—" },
                { label: "Бренд", value: product.brand || "—" },
                { label: "Единица измерения", value: product.unitName || "—" },
                { label: "Цена продажи", value: product.retailPrice ? `${fmt(product.retailPrice)} ₽` : "—" },
                { label: "Себестоимость", value: product.costPrice ? `${fmt(product.costPrice)} ₽` : "—" },
                { label: "Добавлен", value: product.createdAt ? format(new Date(product.createdAt), "dd.MM.yyyy", { locale: ru }) : "—" },
              ].map(({ label, value }) => (
                <div key={label}>
                  <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
                  <p className="text-sm font-medium">{value}</p>
                </div>
              ))}
              {product.description && (
                <div className="col-span-2">
                  <p className="text-xs text-muted-foreground mb-0.5">Описание</p>
                  <p className="text-sm">{product.description}</p>
                </div>
              )}
            </div>
          </div>

          {/* Движения по товару */}
          <div className="border border-border rounded-xl bg-card shadow-sm">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <ArrowRightLeft size={16} className="text-muted-foreground" /> Движения по товару
              </h2>
              <Link href="/warehouse/movements" className="text-xs text-primary hover:underline">Все движения</Link>
            </div>
            {(product.movements || []).length === 0 ? (
              <div className="py-10 text-center text-muted-foreground text-sm">Движений нет</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Дата</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Тип</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Склад</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Кол-во</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">После</th>
                  </tr>
                </thead>
                <tbody>
                  {product.movements.map((m: any) => {
                    const t = MOVEMENT_TYPE[m.type] ?? { label: m.type, color: "bg-gray-100 text-gray-700" };
                    const isIn = ["receipt", "return"].includes(m.type);
                    return (
                      <tr key={m.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                        <td className="px-4 py-2.5 text-muted-foreground text-xs whitespace-nowrap">
                          {format(new Date(m.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${t.color}`}>{t.label}</span>
                        </td>
                        <td className="px-4 py-2.5 text-muted-foreground">{m.warehouseName || "—"}</td>
                        <td className={`px-4 py-2.5 text-right font-mono font-bold ${isIn ? "text-emerald-600" : "text-red-600"}`}>
                          {isIn ? "+" : "-"}{m.quantity}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">{m.quantityAfter ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Заказы */}
          <div className="border border-border rounded-xl bg-card shadow-sm">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <ShoppingCart size={16} className="text-muted-foreground" /> Заказы клиентов ({product.orders?.length || 0})
              </h2>
            </div>
            {(product.orders || []).length === 0 ? (
              <div className="py-8 text-center text-muted-foreground text-sm">В заказах не используется</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Заказ</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Статус</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Кол-во</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Цена</th>
                  </tr>
                </thead>
                <tbody>
                  {product.orders.map((o: any, i: number) => (
                    <tr key={i} className="border-b border-border last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-2.5">
                        <Link href={`/orders/${o.orderId}`} className="text-primary hover:underline font-medium">#{o.orderNumber || o.orderId}</Link>
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{ORDER_STATUS[o.orderStatus] || o.orderStatus}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{o.quantity}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{o.price ? `${fmt(o.price)} ₽` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Поступления */}
          <div className="border border-border rounded-xl bg-card shadow-sm">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <FileText size={16} className="text-muted-foreground" /> Поступления ({product.receipts?.length || 0})
              </h2>
            </div>
            {(product.receipts || []).length === 0 ? (
              <div className="py-8 text-center text-muted-foreground text-sm">В поступлениях не участвовал</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Поступление</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Статус</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Кол-во</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Себест.</th>
                  </tr>
                </thead>
                <tbody>
                  {product.receipts.map((r: any, i: number) => (
                    <tr key={i} className="border-b border-border last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-2.5">
                        <Link href="/warehouse/receipts" className="text-primary hover:underline font-medium">#{r.receiptNumber || r.receiptId}</Link>
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{RECEIPT_STATUS[r.receiptStatus] || r.receiptStatus}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{r.quantity}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{r.costPrice ? `${fmt(r.costPrice)} ₽` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Остатки на складах */}
        <div className="space-y-4">
          <div className="border border-border rounded-xl bg-card shadow-sm">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Box size={16} className="text-muted-foreground" /> Остатки на складах
              </h2>
            </div>
            <div className="p-4 space-y-2">
              {(product.stockLevels || []).length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Нет на складах</p>
              ) : (
                product.stockLevels.map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div>
                      <p className="text-sm font-medium">{s.warehouseName || `Склад #${s.warehouseId}`}</p>
                      {Number(s.reserved) > 0 && (
                        <p className="text-xs text-muted-foreground">Резерв: {s.reserved}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className={`text-base font-bold font-mono ${Number(s.quantity) <= 2 ? "text-destructive" : "text-foreground"}`}>
                        {s.quantity} <span className="text-xs font-normal text-muted-foreground">{product.unitName || "шт"}</span>
                      </p>
                    </div>
                  </div>
                ))
              )}
              {(product.stockLevels || []).length > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground font-medium">Итого</p>
                  <p className="text-sm font-bold font-mono">{totalStock} {product.unitName || "шт"}</p>
                </div>
              )}
            </div>
          </div>

          {/* Финансовый итог */}
          {(product.retailPrice || product.costPrice) && (
            <div className="border border-border rounded-xl bg-card shadow-sm p-4 space-y-2">
              <h2 className="text-sm font-semibold mb-3">Стоимость остатков</h2>
              {product.costPrice && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">По себестоимости</span>
                  <span className="font-mono font-medium">{fmt(totalStock * Number(product.costPrice))} ₽</span>
                </div>
              )}
              {product.retailPrice && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">По рознице</span>
                  <span className="font-mono font-medium">{fmt(totalStock * Number(product.retailPrice))} ₽</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
