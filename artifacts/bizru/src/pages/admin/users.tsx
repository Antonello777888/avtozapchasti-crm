import { useGetUsers } from "@workspace/api-client-react";

export default function Users() {
  const { data: users } = useGetUsers();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-display font-bold text-foreground">Пользователи</h1>
      
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-muted/50 text-muted-foreground text-sm">
            <tr>
              <th className="py-3 px-6 font-medium">Имя</th>
              <th className="py-3 px-6 font-medium">Email</th>
              <th className="py-3 px-6 font-medium">Роль</th>
              <th className="py-3 px-6 font-medium">Статус</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users?.map(user => (
              <tr key={user.id} className="hover:bg-muted/30">
                <td className="py-3 px-6 font-medium">{user.name}</td>
                <td className="py-3 px-6 text-muted-foreground">{user.email}</td>
                <td className="py-3 px-6 capitalize text-sm">
                  <span className="bg-secondary text-secondary-foreground px-2 py-1 rounded-md">{user.role}</span>
                </td>
                <td className="py-3 px-6">
                  {user.isActive ? 
                    <span className="text-emerald-600 text-sm font-medium">Активен</span> : 
                    <span className="text-red-600 text-sm font-medium">Заблокирован</span>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
