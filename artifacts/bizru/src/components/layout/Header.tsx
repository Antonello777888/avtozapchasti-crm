import { Bell, Search } from "lucide-react";
import { useGetNotifications } from "@workspace/api-client-react";

export function Header() {
  const { data: notifications } = useGetNotifications();
  const unreadCount = notifications?.filter(n => !n.isRead).length || 0;

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-8 sticky top-0 z-30 shadow-sm shadow-black/5">
      <div className="flex-1 max-w-xl">
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4 transition-colors group-focus-within:text-primary" />
          <input 
            type="text" 
            placeholder="Поиск по системе..." 
            className="w-full bg-muted/50 border border-transparent rounded-full py-2 pl-10 pr-4 text-sm focus:outline-none focus:bg-background focus:border-primary/30 focus:ring-2 focus:ring-primary/20 transition-all duration-300"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button className="relative p-2 text-muted-foreground hover:text-foreground transition-colors rounded-full hover:bg-muted">
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-destructive rounded-full shadow-sm shadow-destructive/50 ring-2 ring-card animate-pulse" />
          )}
        </button>
      </div>
    </header>
  );
}
