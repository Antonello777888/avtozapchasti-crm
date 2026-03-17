import { useGetSuppliers } from "@workspace/api-client-react";

export default function Suppliers() {
  const { data: suppliers } = useGetSuppliers();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Поставщики</h1>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {suppliers?.map(s => (
          <div key={s.id} className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <h3 className="text-xl font-bold mb-2">{s.name}</h3>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>Контакт: <span className="text-foreground">{s.contactPerson}</span></p>
              <p>Email: <span className="text-foreground">{s.email}</span></p>
              <p>Телефон: <span className="text-foreground">{s.phone}</span></p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
