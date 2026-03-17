import { useState } from "react";
import { useGetClients, useCreateClient, useUpdateClient, useDeleteClient } from "@workspace/api-client-react";
import { Plus, Search, Edit2, Trash2, Mail, Phone, Building2 } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

export default function Clients() {
  const [search, setSearch] = useState("");
  const { data, isLoading, refetch } = useGetClients({ search });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<any>(null);
  const { toast } = useToast();

  const createMut = useCreateClient({ onSuccess: () => { refetch(); setIsModalOpen(false); toast({title:"Успех", description:"Клиент добавлен"}); }});
  const updateMut = useUpdateClient({ onSuccess: () => { refetch(); setIsModalOpen(false); toast({title:"Успех", description:"Клиент обновлен"}); }});
  const deleteMut = useDeleteClient({ onSuccess: () => { refetch(); toast({title:"Успех", description:"Клиент удален"}); }});

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const clientData = {
      name: formData.get("name") as string,
      email: formData.get("email") as string,
      phone: formData.get("phone") as string,
      company: formData.get("company") as string,
    };

    if (editingClient) {
      updateMut.mutate({ id: editingClient.id, data: clientData });
    } else {
      createMut.mutate({ data: clientData });
    }
  };

  const openEdit = (client: any) => {
    setEditingClient(client);
    setIsModalOpen(true);
  };

  const openNew = () => {
    setEditingClient(null);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Клиенты</h1>
          <p className="text-muted-foreground mt-1">Управление базой клиентов</p>
        </div>
        <button 
          onClick={openNew}
          className="bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-medium shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 flex items-center gap-2"
        >
          <Plus size={18} />
          Новый клиент
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border flex gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <input 
              type="text" 
              placeholder="Поиск по имени, email или телефону..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-muted/50 border-transparent rounded-lg text-sm focus:bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground">Загрузка...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-muted/50 text-muted-foreground text-sm">
                <tr>
                  <th className="py-3 px-6 font-medium">Имя / Компания</th>
                  <th className="py-3 px-6 font-medium">Контакты</th>
                  <th className="py-3 px-6 font-medium">Сумма покупок</th>
                  <th className="py-3 px-6 font-medium">Добавлен</th>
                  <th className="py-3 px-6 font-medium text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data?.data.map((client) => (
                  <tr key={client.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="py-4 px-6">
                      <div className="font-semibold text-foreground">{client.name}</div>
                      {client.company && (
                        <div className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Building2 size={12} /> {client.company}
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-6">
                      <div className="space-y-1">
                        {client.email && (
                          <div className="text-sm flex items-center gap-2 text-muted-foreground">
                            <Mail size={14} /> {client.email}
                          </div>
                        )}
                        {client.phone && (
                          <div className="text-sm flex items-center gap-2 text-muted-foreground">
                            <Phone size={14} /> {client.phone}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-6 font-medium">
                      {client.totalPurchases ? `${client.totalPurchases.toLocaleString('ru-RU')} ₽` : '0 ₽'}
                    </td>
                    <td className="py-4 px-6 text-sm text-muted-foreground">
                      {format(new Date(client.createdAt), 'dd MMM yyyy', { locale: ru })}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit(client)} className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors">
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => { if(confirm('Удалить?')) deleteMut.mutate({id: client.id})}} 
                          className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {data?.data.length === 0 && (
                  <tr><td colSpan={5} className="py-12 text-center text-muted-foreground">Клиенты не найдены</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-card w-full max-w-md rounded-2xl shadow-xl border border-border animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-bold">{editingClient ? 'Редактировать клиента' : 'Новый клиент'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">ФИО *</label>
                <input name="name" defaultValue={editingClient?.name} required className="w-full px-3 py-2 rounded-lg border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Компания</label>
                <input name="company" defaultValue={editingClient?.company} className="w-full px-3 py-2 rounded-lg border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Телефон</label>
                <input name="phone" defaultValue={editingClient?.phone} className="w-full px-3 py-2 rounded-lg border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input name="email" type="email" defaultValue={editingClient?.email} className="w-full px-3 py-2 rounded-lg border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-muted-foreground hover:bg-muted rounded-lg font-medium">Отмена</button>
                <button type="submit" disabled={createMut.isPending || updateMut.isPending} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 shadow-sm disabled:opacity-50">
                  {editingClient ? 'Сохранить' : 'Создать'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
