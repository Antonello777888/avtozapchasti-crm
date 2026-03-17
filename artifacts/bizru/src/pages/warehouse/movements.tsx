import { useGetStockMovements } from "@workspace/api-client-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const TYPE_MAP = {
  receipt: { label: "Приемка", color: "text-emerald-600 bg-emerald-100" },
  shipment: { label: "Отгрузка", color: "text-blue-600 bg-blue-100" },
  write_off: { label: "Списание", color: "text-red-600 bg-red-100" },
  transfer: { label: "Перемещение", color: "text-purple-600 bg-purple-100" }
};

export default function Movements() {
  const { data: movements } = useGetStockMovements();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Движение товаров</h1>
        <p className="text-muted-foreground mt-1">История операций на складе</p>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-muted/50 text-muted-foreground text-sm">
            <tr>
              <th className="py-3 px-6 font-medium">Дата</th>
              <th className="py-3 px-6 font-medium">Тип</th>
              <th className="py-3 px-6 font-medium">Товар</th>
              <th className="py-3 px-6 font-medium">Кол-во</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {movements?.map((m) => {
              const typeInfo = TYPE_MAP[m.type as keyof typeof TYPE_MAP];
              const isPositive = m.type === 'receipt';
              return (
                <tr key={m.id} className="hover:bg-muted/30">
                  <td className="py-3 px-6 text-sm text-muted-foreground">
                    {format(new Date(m.createdAt), 'dd.MM.yyyy HH:mm', { locale: ru })}
                  </td>
                  <td className="py-3 px-6">
                    <span className={`px-2.5 py-1 rounded-md text-xs font-medium ${typeInfo.color}`}>
                      {typeInfo.label}
                    </span>
                  </td>
                  <td className="py-3 px-6 font-medium">{m.productName}</td>
                  <td className="py-3 px-6 font-bold">
                    <span className={isPositive ? 'text-emerald-600' : m.type === 'write_off' ? 'text-red-600' : ''}>
                      {isPositive ? '+' : '-'}{m.quantity}
                    </span>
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
