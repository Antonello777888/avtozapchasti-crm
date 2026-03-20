import { useRoute, Link } from "wouter";
import { useReceipt } from "@/lib/api";
import { ChevronLeft, Warehouse, User, Calendar, MessageSquare, Package, FileText } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  draft: { label: "Черновик", color: "bg-gray-100 text-gray-600" },
  posted: { label: "Проведён", color: "bg-green-100 text-green-700" },
  cancelled: { label: "Отменён", color: "bg-red-100 text-red-700" },
};

const fmt = (n: any) =>
  Number(n || 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ReceiptDetailPage() {
  const [, params] = useRoute("/warehouse/receipts/:id");
  const id = params?.id ? parseInt(params.id) : 0;
  const { data: receipt, isLoading } = useReceipt(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32 text-muted-foreground">
        Загрузка...
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-muted-foreground gap-3">
        <FileText size={48} className="opacity-20" />
        <p>Приход не найден</p>
        <Link href="/warehouse/receipts">
          <button className="text-primary hover:underline text-sm">← Назад к приходам</button>
        </Link>
      </div>
    );
  }

  const st = STATUS_LABEL[receipt.status] ?? { label: receipt.status, color: "bg-gray-100 text-gray-600" };
  const items: any[] = (receipt as any).items ?? [];
  const total = items.reduce((s: number, i: any) => s + Number(i.quantity) * Number(i.costPrice), 0);

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/warehouse/receipts">
          <button className="p-2 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors">
            <ChevronLeft size={20} />
          </button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold font-mono">{receipt.number}</h1>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${st.color}`}>
              {st.label}
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">Карточка прихода</p>
        </div>
      </div>

      {/* Meta info cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1.5">
            <Calendar size={12} /> Дата
          </div>
          <div className="text-sm font-medium">
            {format(new Date(receipt.createdAt), "dd.MM.yyyy", { locale: ru })}
          </div>
          <div className="text-xs text-muted-foreground">
            {format(new Date(receipt.createdAt), "HH:mm", { locale: ru })}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1.5">
            <User size={12} /> Поставщик
          </div>
          {(receipt as any).supplierId ? (
            <Link href="/suppliers" className="text-sm font-medium text-primary hover:underline">
              {(receipt as any).supplierName || `#${(receipt as any).supplierId}`}
            </Link>
          ) : (
            <div className="text-sm text-muted-foreground">—</div>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1.5">
            <Warehouse size={12} /> Склад
          </div>
          <div className="text-sm font-medium">
            {(receipt as any).warehouseName || <span className="text-muted-foreground">—</span>}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1.5">
            <Package size={12} /> Позиций
          </div>
          <div className="text-sm font-medium">{items.length}</div>
        </div>
      </div>

      {/* Comment */}
      {receipt.comment && (
        <div className="bg-card border border-border rounded-xl p-4 flex items-start gap-3">
          <MessageSquare size={16} className="text-muted-foreground mt-0.5 flex-shrink-0" />
          <p className="text-sm text-foreground">{receipt.comment}</p>
        </div>
      )}

      {/* Items table */}
      <div>
        <h2 className="text-base font-semibold mb-3">Позиции прихода</h2>
        <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Товар</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Артикул</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground w-24">Кол-во</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground w-32">Себест., ₽</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground w-32">Сумма, ₽</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-muted-foreground text-sm">
                    Позиций нет
                  </td>
                </tr>
              )}
              {items.map((item: any, idx: number) => (
                <tr key={idx} className="border-t border-border first:border-0 hover:bg-muted/20">
                  <td className="px-4 py-3">
                    {item.productId ? (
                      <Link href={`/warehouse/products/${item.productId}`}
                        className="font-medium text-primary hover:underline">
                        {item.nameSnapshot || item.productName || `Товар #${item.productId}`}
                      </Link>
                    ) : (
                      <span className="font-medium">{item.nameSnapshot || "—"}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground font-mono text-xs">
                    {item.articleSnapshot || item.productArticle || "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono">
                    {Number(item.quantity).toLocaleString("ru-RU", { maximumFractionDigits: 3 })}
                  </td>
                  <td className="px-4 py-3 text-right font-mono">
                    {fmt(item.costPrice)} ₽
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold">
                    {fmt(Number(item.quantity) * Number(item.costPrice))} ₽
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-muted/30 border-t-2 border-border">
              <tr>
                <td colSpan={4} className="px-4 py-3 text-sm font-semibold text-right">Итого:</td>
                <td className="px-4 py-3 text-right font-mono font-bold text-base">{fmt(total)} ₽</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Total summary */}
      <div className="flex justify-end">
        <div className="bg-card border border-border rounded-xl p-5 text-right">
          <div className="text-sm text-muted-foreground mb-1">Итоговая сумма прихода</div>
          <div className="text-2xl font-bold font-mono">{fmt(receipt.totalCost)} ₽</div>
        </div>
      </div>
    </div>
  );
}
