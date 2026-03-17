import { useState } from "react";
import { useGetProducts, useCreateSale, useGetClients } from "@workspace/api-client-react";
import { Search, ShoppingCart, Trash2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type CartItem = { product: any, quantity: number };

export default function NewSale() {
  const [search, setSearch] = useState("");
  const { data: products } = useGetProducts({ search });
  const { data: clients } = useGetClients();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<'cash'|'card'|'qr'>('card');
  const [clientId, setClientId] = useState<number | undefined>();
  const { toast } = useToast();

  const createSaleMut = useCreateSale({
    onSuccess: () => {
      toast({ title: "Продажа успешна", description: "Чек пробит", variant: "default" });
      setCart([]);
    }
  });

  const addToCart = (product: any) => {
    setCart(prev => {
      const ex = prev.find(item => item.product.id === product.id);
      if (ex) return prev.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...prev, { product, quantity: 1 }];
    });
  };

  const removeFromCart = (id: number) => setCart(prev => prev.filter(i => i.product.id !== id));
  
  const subtotal = cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);

  const handleCheckout = () => {
    if (cart.length === 0) return;
    createSaleMut.mutate({
      data: {
        clientId: clientId || undefined,
        items: cart.map(i => ({ productId: i.product.id, quantity: i.quantity })),
        paymentMethod,
        discount: 0
      }
    });
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-8rem)]">
      {/* Products Panel */}
      <div className="flex-1 flex flex-col bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <input 
              type="text" placeholder="Штрихкод или название товара..." 
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none shadow-sm"
              autoFocus
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 content-start">
          {products?.data.map(p => (
            <button 
              key={p.id} onClick={() => addToCart(p)}
              className="text-left bg-background border border-border p-4 rounded-xl hover:border-primary hover:shadow-md transition-all group flex flex-col justify-between h-32"
            >
              <span className="font-medium leading-tight group-hover:text-primary transition-colors line-clamp-2">{p.name}</span>
              <div>
                <div className="text-xs text-muted-foreground mb-1">Остаток: {p.stock}</div>
                <div className="font-bold text-lg">{p.price.toLocaleString('ru-RU')} ₽</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Cart Panel */}
      <div className="w-full lg:w-96 flex flex-col bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-primary text-primary-foreground flex items-center gap-2">
          <ShoppingCart size={20} />
          <h2 className="font-bold text-lg">Текущий чек</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-muted/10">
          {cart.map(item => (
            <div key={item.product.id} className="flex items-center justify-between bg-background p-3 rounded-lg border border-border shadow-sm">
              <div className="flex-1 pr-2 min-w-0">
                <div className="font-medium text-sm truncate">{item.product.name}</div>
                <div className="text-xs text-muted-foreground">{item.product.price} ₽ × {item.quantity}</div>
              </div>
              <div className="font-bold whitespace-nowrap">{(item.product.price * item.quantity).toLocaleString('ru-RU')} ₽</div>
              <button onClick={() => removeFromCart(item.product.id)} className="ml-3 text-muted-foreground hover:text-destructive p-1">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {cart.length === 0 && (
            <div className="text-center text-muted-foreground pt-12 flex flex-col items-center">
              <ShoppingCart size={48} className="opacity-20 mb-4" />
              <p>Корзина пуста</p>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-border space-y-4">
          <div>
            <select 
              className="w-full p-2.5 bg-background border border-border rounded-lg text-sm mb-3"
              value={clientId || ''} onChange={e => setClientId(Number(e.target.value))}
            >
              <option value="">Розничный покупатель</option>
              {clients?.data.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            
            <div className="flex gap-2">
              {[
                { id: 'card', label: 'Карта' },
                { id: 'cash', label: 'Наличные' },
                { id: 'qr', label: 'QR' }
              ].map(m => (
                <button
                  key={m.id} onClick={() => setPaymentMethod(m.id as any)}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-all ${paymentMethod === m.id ? 'bg-primary/10 border-primary text-primary' : 'bg-background border-border text-muted-foreground hover:bg-muted'}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-end pt-2 border-t border-border">
            <span className="text-muted-foreground">Итого:</span>
            <span className="text-3xl font-display font-bold text-foreground">{subtotal.toLocaleString('ru-RU')} ₽</span>
          </div>
          
          <button 
            onClick={handleCheckout}
            disabled={cart.length === 0 || createSaleMut.isPending}
            className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold text-lg shadow-lg shadow-emerald-500/25 transition-all hover:-translate-y-0.5 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <CheckCircle2 size={24} />
            Оплатить
          </button>
        </div>
      </div>
    </div>
  );
}
