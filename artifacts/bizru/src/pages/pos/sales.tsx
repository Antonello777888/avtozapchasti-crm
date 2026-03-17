import { useGetSales } from "@workspace/api-client-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function SalesHistory() {
  const { data } = useGetSales();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-display font-bold text-foreground">История продаж</h1>
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-muted/50 text-muted-foreground text-sm">
            <tr>
              <th className="py-3 px-6 font-medium">Чек №</th>
              <th className="py-3 px-6 font-medium">Дата</th>
              <th className="py-3 px-6 font-medium">Оплата</th>
              <th className="py-3 px-6 font-medium">Клиент</th>
              <th className="py-3 px-6 font-medium text-right">Сумма</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.data.map((sale) => (
              <tr key={sale.id} className="hover:bg-muted/30">
                <td className="py-3 px-6 font-mono text-sm">{sale.receiptNumber}</td>
                <td className="py-3 px-6 text-sm">{format(new Date(sale.createdAt), 'dd.MM.yyyy HH:mm')}</td>
                <td className="py-3 px-6 capitalize text-sm">{sale.paymentMethod}</td>
                <td className="py-3 px-6">{sale.clientName || 'Розничный'}</td>
                <td className="py-3 px-6 font-bold text-right">{sale.total.toLocaleString('ru-RU')} ₽</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
