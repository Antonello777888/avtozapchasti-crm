import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, Users, Package, ArrowRightLeft, Truck,
  ShoppingCart, BarChart3, Settings, ShieldCheck, LogOut,
  Box, Wallet, ClipboardList, FileText, TrendingUp,
  Minus, BookOpen, Building2, Warehouse, Scale, Trash2, ClipboardX,
  ChevronDown, ChevronRight, PanelLeftClose,
} from "lucide-react";
import { useMe, useModules, useDeleteRequestsCount } from "@/lib/api";
import { cn } from "@/lib/utils";

interface SidebarProps {
  onCollapse: () => void;
}

function loadGroupState(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem("sidebar_groups") || "{}"); } catch { return {}; }
}
function saveGroupState(s: Record<string, boolean>) {
  localStorage.setItem("sidebar_groups", JSON.stringify(s));
}

export function Sidebar({ onCollapse }: SidebarProps) {
  const [location, navigate] = useLocation();
  const { data: modules } = useModules();
  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data: drCount } = useDeleteRequestsCount();
  const pendingCount: number = isAdmin ? (drCount?.count ?? 0) : 0;

  const [groupOpen, setGroupOpen] = useState<Record<string, boolean>>(loadGroupState);

  function toggleGroup(title: string) {
    setGroupOpen(prev => {
      const next = { ...prev, [title]: prev[title] === false ? true : false };
      saveGroupState(next);
      return next;
    });
  }

  function isGroupOpen(title: string) {
    return groupOpen[title] !== false;
  }

  function handleLogout() {
    const token = localStorage.getItem("auth_token");
    fetch(import.meta.env.BASE_URL.replace(/\/$/, "") + "/api/auth/logout", {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" }
    }).finally(() => {
      localStorage.removeItem("auth_token");
      navigate("/login");
    });
  }

  const isEnabled = (id: string) => {
    if (!modules) return true;
    const mod = (modules as any[]).find(m => m.id === id);
    return mod ? mod.isEnabled : false;
  };

  const navGroups = [
    {
      title: "Главная",
      items: [{ href: "/", icon: LayoutDashboard, label: "Дашборд" }]
    },
    {
      title: "Продажи",
      moduleId: "orders",
      items: [
        { href: "/orders", icon: ShoppingCart, label: "Заказы покупателей" },
        { href: "/supplier-orders", icon: ClipboardList, label: "Заказы поставщикам" },
      ]
    },
    {
      title: "Склад",
      moduleId: "warehouse",
      items: [
        { href: "/warehouse/products", icon: Package, label: "Товары" },
        { href: "/warehouse/stock", icon: Box, label: "Остатки" },
        { href: "/warehouse/receipts", icon: FileText, label: "Приходы" },
        { href: "/warehouse/writeoffs", icon: Minus, label: "Списания" },
        { href: "/warehouse/movements", icon: ArrowRightLeft, label: "Движения" },
      ]
    },
    {
      title: "CRM",
      moduleId: "clients",
      items: [
        { href: "/clients", icon: Users, label: "Клиенты" },
        { href: "/suppliers", icon: Truck, label: "Поставщики" },
      ]
    },
    {
      title: "Финансы",
      moduleId: "finance",
      items: [
        { href: "/finance", icon: Wallet, label: "Счета и платежи" },
      ]
    },
    {
      title: "Аналитика",
      moduleId: "reports",
      items: [
        { href: "/reports", icon: BarChart3, label: "Отчёты" },
        { href: "/reports/salary", icon: TrendingUp, label: "Зарплата" },
      ]
    },
    {
      title: "Справочники",
      items: [
        { href: "/references", icon: BookOpen, label: "Все справочники" },
        { href: "/references/organizations", icon: Building2, label: "Организации" },
        { href: "/references/warehouses", icon: Warehouse, label: "Склады" },
        { href: "/references/units", icon: Scale, label: "Единицы измерения" },
      ]
    },
    {
      title: "Система",
      adminOnly: true,
      items: [
        { href: "/settings", icon: Settings, label: "Настройки" },
        { href: "/admin/users", icon: ShieldCheck, label: "Пользователи" },
        { href: "/admin/modules", icon: Box, label: "Модули" },
        { href: "/admin/delete-requests", icon: ClipboardX, label: "Запросы на удаление", badge: pendingCount > 0 ? pendingCount : undefined },
        { href: "/admin/trash", icon: Trash2, label: "Корзина" },
      ]
    }
  ];

  return (
    <aside className="w-64 bg-sidebar text-sidebar-foreground flex flex-col h-screen fixed top-0 left-0 z-40 border-r border-sidebar-border overflow-y-auto">
      {/* Header */}
      <div className="p-4 flex items-center gap-3 border-b border-sidebar-border shrink-0">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-blue-400 flex items-center justify-center text-white font-bold shadow-lg shadow-primary/20 shrink-0">
          <Box size={18} />
        </div>
        <span className="font-display font-bold text-lg tracking-tight flex-1 truncate">АвтоЗапчасти</span>
        <button
          onClick={onCollapse}
          className="p-1.5 rounded-lg text-sidebar-foreground/40 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
          title="Свернуть меню"
        >
          <PanelLeftClose size={16} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navGroups.map((group, idx) => {
          if (group.moduleId && !isEnabled(group.moduleId)) return null;
          if ((group as any).adminOnly && !isAdmin) return null;

          const open = isGroupOpen(group.title);
          const hasActive = group.items.some((item: any) =>
            location === item.href || (item.href !== "/" && location.startsWith(item.href))
          );

          return (
            <div key={idx} className="mb-1">
              <button
                onClick={() => toggleGroup(group.title)}
                className={cn(
                  "w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors group",
                  hasActive && !open ? "bg-primary/10 text-primary" : "hover:bg-sidebar-accent/50"
                )}
              >
                <span className={cn(
                  "flex-1 text-xs font-semibold uppercase tracking-wider",
                  hasActive && !open ? "text-primary" : "text-sidebar-foreground/50"
                )}>
                  {group.title}
                </span>
                {open
                  ? <ChevronDown size={12} className="text-sidebar-foreground/30" />
                  : <ChevronRight size={12} className="text-sidebar-foreground/30" />
                }
              </button>

              {open && (
                <ul className="mt-0.5 space-y-0.5 pl-1">
                  {group.items.map((item: any) => {
                    const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
                    return (
                      <li key={item.href}>
                        <Link href={item.href} className={cn(
                          "flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-150 group text-sm font-medium",
                          isActive
                            ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                        )}>
                          <item.icon size={16} className={cn(
                            "shrink-0 transition-transform duration-150 group-hover:scale-110",
                            isActive ? "text-primary-foreground" : "text-sidebar-foreground/50 group-hover:text-sidebar-accent-foreground"
                          )} />
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge !== undefined && (
                            <span className={cn(
                              "text-xs font-bold px-1.5 py-0.5 rounded-full min-w-5 text-center",
                              isActive ? "bg-white/20 text-white" : "bg-amber-500 text-white"
                            )}>
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="p-4 border-t border-sidebar-border bg-sidebar-accent/30 shrink-0">
        <div className="flex items-center gap-3 mb-3 px-2">
          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm shrink-0">
            {(user as any)?.name?.charAt(0) || "U"}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-sidebar-foreground truncate">{(user as any)?.name}</p>
            <p className="text-xs text-sidebar-foreground/50">{(user as any)?.role === "admin" ? "Администратор" : "Менеджер"}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-sidebar-foreground/70 hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
        >
          <LogOut size={15} />
          Выйти
        </button>
      </div>
    </aside>
  );
}
