import { useMovements } from "@/lib/api";
import { Link } from "wouter";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowRightLeft } from "lucide-react";

const TYPE_MAP: Record<string, { label: string; color: string }> = {
  receipt: { label: "Приёмка", color: "text-emerald-700 bg-emerald-100" },
  shipment: { label: "Отгрузка", color: "text-blue-700 bg-blue-100" },
  write_off: { label: "Списание", color: "text-red-700 bg-red-100" },
  transfer: { label: "Перемещение", color: "text-purple-700 bg-purple-100" },
  return: { label: "Возврат", color: "text-orange-700 bg-orange-100" },
};

export default function Movements() {
  const { data, isLoading } = useMovements();
  const movements: any[] = data?.data ?? (Array.isArray(data) ? data : []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Движение товаров</h1>
        <p className="text-sm text-muted-foreground mt-1">История складских операций</p>
      </div>

      <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Дата</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Тип</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Товар</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Склад</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Кол-во</th>
              <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Документ</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">Загрузка...</td></tr>
            )}
            {!isLoading && movements.length === 0 && (
              <tr><td colSpan={6} className="text-center py-16">
                <ArrowRightLeft size={40} className="mx-auto mb-3 opacity-20 text-muted-foreground" />
                <p className="text-muted-foreground">Движений нет</p>
              </td></tr>
            )}
            {movements.map((m: any) => {
              const typeInfo = TYPE_MAP[m.movementType] ?? { label: m.movementType, color: "bg-gray-100 text-gray-700" };
              const qty = Number(m.quantity);
              const isIn = ["receipt", "return"].includes(m.movementType);
              return (
                <tr key={m.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {format(new Date(m.createdAt), "dd.MM.yyyy HH:mm", { locale: ru })}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${typeInfo.color}`}>
                      {typeInfo.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium">{m.productName ?? m.product?.name ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{m.warehouseName ?? m.warehouse?.name ?? "—"}</td>
                  <td className={`px-4 py-3 text-right font-mono font-bold ${isIn ? "text-emerald-600" : "text-red-600"}`}>
                    {isIn ? "+" : "-"}{qty}
                  </td>
                  <td className="px-4 py-3">
                    {m.documentType === "receipt" && m.documentId
                      ? <Link href="/warehouse/receipts" className="text-xs text-primary hover:underline font-medium">Приход #{m.documentId}</Link>
                      : m.documentType === "order" && m.documentId
                      ? <Link href={`/orders/${m.documentId}`} className="text-xs text-primary hover:underline font-medium">Заказ #{m.documentId}</Link>
                      : m.documentType === "write_off" && m.documentId
                      ? <Link href="/warehouse/writeoffs" className="text-xs text-primary hover:underline font-medium">Списание #{m.documentId}</Link>
                      : m.documentType === "supplier_order" && m.documentId
                      ? <Link href="/supplier-orders" className="text-xs text-primary hover:underline font-medium">Заказ пост. #{m.documentId}</Link>
                      : <span className="text-muted-foreground text-xs">{m.note ?? "—"}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
