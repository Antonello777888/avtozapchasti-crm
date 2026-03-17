import { useState } from "react";
import { useGetProducts, useCreateProduct } from "@workspace/api-client-react";
import { Plus, Search, AlertTriangle } from "lucide-react";

export default function Products() {
  const [search, setSearch] = useState("");
  const { data: productsData, isLoading } = useGetProducts({ search });
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Справочник товаров</h1>
          <p className="text-muted-foreground mt-1">Номенклатура и остатки</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-medium shadow-md flex items-center gap-2"
        >
          <Plus size={18} />
          Новый товар
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <input 
              type="text" 
              placeholder="Поиск по названию или артикулу..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-muted/50 border-transparent rounded-lg text-sm focus:bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-muted/50 text-muted-foreground text-sm">
              <tr>
                <th className="py-3 px-6 font-medium">Артикул</th>
                <th className="py-3 px-6 font-medium">Название</th>
                <th className="py-3 px-6 font-medium">Цена</th>
                <th className="py-3 px-6 font-medium">Остаток</th>
                <th className="py-3 px-6 font-medium">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {productsData?.data.map((product) => {
                const isLow = product.minStock !== undefined && product.stock <= product.minStock;
                return (
                  <tr key={product.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3 px-6 text-sm text-muted-foreground font-mono">{product.sku || '-'}</td>
                    <td className="py-3 px-6 font-medium text-foreground">{product.name}</td>
                    <td className="py-3 px-6">{product.price.toLocaleString('ru-RU')} ₽</td>
                    <td className="py-3 px-6">
                      <span className={`font-medium ${isLow ? 'text-red-600' : ''}`}>
                        {product.stock} {product.unit || 'шт'}
                      </span>
                    </td>
                    <td className="py-3 px-6">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-700 rounded-md text-xs font-medium">
                          <AlertTriangle size={12} /> Мало
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 bg-emerald-100 text-emerald-700 rounded-md text-xs font-medium">
                          В норме
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
