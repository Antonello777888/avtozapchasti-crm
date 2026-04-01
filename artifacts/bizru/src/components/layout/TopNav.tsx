import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, Users, Package, ArrowRightLeft, Truck,
  ShoppingCart, BarChart3, Settings, ShieldCheck,
  Box, Wallet, ClipboardList, FileText, TrendingUp,
  Minus, BookOpen, Building2, Warehouse, Scale, Trash2, ClipboardX,
  PanelLeftOpen, LogOut, ChevronDown,
} from "lucide-react";
import { useMe, useModules, useDeleteRequestsCount } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useRef, useState, useEffect } from "react";

interface TopNavProps {
  onExpand: () => void;
}

type NavGroup = {
  title: string;
  icon: React.ElementType;
  moduleId?: string;
  adminOnly?: boolean;
  items: { href: string; icon: React.ElementType; label: string; badge?: number }[];
};

export function TopNav({ onExpand }: TopNavProps) {
  const [location, navigate] = useLocation();
  const { data: modules } = useModules();
  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data: drCount } = useDeleteRequestsCount();
  const pendingCount: number = isAdmin ? (drCount?.count ?? 0) : 0;

  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number } | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const navScrollRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, scrollLeft: 0 });

  // Horizontal scroll via vertical wheel
  useEffect(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      const target = e.target as Node;
      if (
        navScrollRef.current && !navScrollRef.current.contains(target) &&
        dropdownRef.current && !dropdownRef.current.contains(target)
      ) {
        setOpenGroup(null);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  // Close on location change
  useEffect(() => { setOpenGroup(null); }, [location]);

  // Drag-to-scroll
  function onNavMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const el = navScrollRef.current;
    if (!el) return;
    // Don't drag if clicking a button/link directly (let click fire)
    isDraggingRef.current = false;
    dragStartRef.current = { x: e.pageX, scrollLeft: el.scrollLeft };

    const onMouseMove = (ev: MouseEvent) => {
      const dx = ev.pageX - dragStartRef.current.x;
      if (Math.abs(dx) > 4) isDraggingRef.current = true;
      if (isDraggingRef.current) {
        el.scrollLeft = dragStartRef.current.scrollLeft - dx;
      }
    };
    const onMouseUp = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }

  function handleGroupClick(e: React.MouseEvent<HTMLButtonElement>, groupTitle: string) {
    if (isDraggingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (openGroup === groupTitle) {
      setOpenGroup(null);
      setDropdownPos(null);
    } else {
      setOpenGroup(groupTitle);
      setDropdownPos({ top: rect.bottom + 4, left: rect.left });
    }
  }

  function handleLogout() {
    const token = localStorage.getItem("auth_token");
    fetch(import.meta.env.BASE_URL.replace(/\/$/, "") + "/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    }).finally(() => {
      localStorage.removeItem("auth_token");
      navigate("/login");
    });
  }

  const isEnabled = (id: string) => {
    if (!modules) return true;
    const mod = (modules as any[]).find((m) => m.id === id);
    return mod ? mod.isEnabled : false;
  };

  const navGroups: NavGroup[] = [
    {
      title: "Главная",
      icon: LayoutDashboard,
      items: [{ href: "/", icon: LayoutDashboard, label: "Дашборд" }],
    },
    {
      title: "Продажи",
      icon: ShoppingCart,
      moduleId: "orders",
      items: [
        { href: "/orders", icon: ShoppingCart, label: "Заказы покупателей" },
        { href: "/supplier-orders", icon: ClipboardList, label: "Заказы поставщикам" },
      ],
    },
    {
      title: "Склад",
      icon: Box,
      moduleId: "warehouse",
      items: [
        { href: "/warehouse/products", icon: Package, label: "Товары" },
        { href: "/warehouse/stock", icon: Box, label: "Остатки" },
        { href: "/warehouse/receipts", icon: FileText, label: "Приходы" },
        { href: "/warehouse/writeoffs", icon: Minus, label: "Списания" },
        { href: "/warehouse/movements", icon: ArrowRightLeft, label: "Движения" },
      ],
    },
    {
      title: "CRM",
      icon: Users,
      moduleId: "clients",
      items: [
        { href: "/clients", icon: Users, label: "Клиенты" },
        { href: "/suppliers", icon: Truck, label: "Поставщики" },
      ],
    },
    {
      title: "Финансы",
      icon: Wallet,
      moduleId: "finance",
      items: [{ href: "/finance", icon: Wallet, label: "Счета и платежи" }],
    },
    {
      title: "Аналитика",
      icon: BarChart3,
      moduleId: "reports",
      items: [
        { href: "/reports", icon: BarChart3, label: "Отчёты" },
        { href: "/reports/salary", icon: TrendingUp, label: "Зарплата" },
      ],
    },
    {
      title: "Справочники",
      icon: BookOpen,
      items: [
        { href: "/references", icon: BookOpen, label: "Все справочники" },
        { href: "/references/organizations", icon: Building2, label: "Организации" },
        { href: "/references/warehouses", icon: Warehouse, label: "Склады" },
        { href: "/references/units", icon: Scale, label: "Единицы измерения" },
      ],
    },
    {
      title: "Система",
      icon: Settings,
      adminOnly: true,
      items: [
        { href: "/settings", icon: Settings, label: "Настройки" },
        { href: "/admin/users", icon: ShieldCheck, label: "Пользователи" },
        { href: "/admin/modules", icon: Box, label: "Модули" },
        {
          href: "/admin/delete-requests",
          icon: ClipboardX,
          label: "Запросы на удаление",
          badge: pendingCount > 0 ? pendingCount : undefined,
        },
        { href: "/admin/trash", icon: Trash2, label: "Корзина" },
      ],
    },
  ];

  const visibleGroups = navGroups.filter((g) => {
    if (g.moduleId && !isEnabled(g.moduleId)) return false;
    if (g.adminOnly && !isAdmin) return false;
    return true;
  });

  const openGroupData = openGroup ? visibleGroups.find(g => g.title === openGroup) : null;

  return (
    <>
      <header className="h-12 bg-sidebar text-sidebar-foreground border-b border-sidebar-border flex items-center gap-1 px-3 fixed top-0 left-0 right-0 z-40 shadow-sm">
        {/* Expand button */}
        <button
          onClick={onExpand}
          className="p-1.5 rounded-lg text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors shrink-0"
          title="Открыть боковое меню"
        >
          <PanelLeftOpen size={17} />
        </button>

        {/* Brand */}
        <Link href="/" className="flex items-center gap-1.5 shrink-0 mr-3">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-primary to-blue-400 flex items-center justify-center text-white font-bold text-xs shadow-sm">
            <Box size={14} />
          </div>
          <span className="font-bold text-sm hidden sm:block">АвтоЗапчасти</span>
        </Link>

        {/* Scrollable nav */}
        <nav
          ref={navScrollRef}
          className="flex-1 flex items-center gap-0.5 min-w-0 overflow-x-auto cursor-grab active:cursor-grabbing select-none"
          style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.2) transparent" }}
          onMouseDown={onNavMouseDown}
        >
          {visibleGroups.map((group) => {
            const isGroupActive = group.items.some(
              (item) =>
                location === item.href ||
                (item.href !== "/" && location.startsWith(item.href))
            );
            const isOpen = openGroup === group.title;
            const isSingle = group.items.length === 1;

            if (isSingle) {
              return (
                <Link
                  key={group.title}
                  href={group.items[0].href}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0",
                    isGroupActive
                      ? "bg-primary text-primary-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  )}
                >
                  <group.icon size={13} />
                  <span>{group.title}</span>
                </Link>
              );
            }

            const totalBadge = group.items.reduce((s, i) => s + (i.badge ?? 0), 0);
            return (
              <div key={group.title} className="shrink-0">
                <button
                  onClick={(e) => handleGroupClick(e, group.title)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors relative",
                    isGroupActive || isOpen
                      ? "bg-primary text-primary-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  )}
                >
                  <group.icon size={13} />
                  <span>{group.title}</span>
                  <ChevronDown
                    size={11}
                    className={cn("transition-transform duration-150 ml-0.5", isOpen && "rotate-180")}
                  />
                  {totalBadge > 0 && (
                    <span className="absolute -top-1 -right-1 text-[10px] font-bold px-1 py-0 rounded-full bg-amber-500 text-white min-w-4 text-center">
                      {totalBadge}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </nav>

        {/* User menu */}
        <div className="relative shrink-0" ref={userMenuRef}>
          <button
            onClick={() => setUserMenuOpen((p) => !p)}
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent transition-colors"
          >
            <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs">
              {(user as any)?.name?.charAt(0) || "U"}
            </div>
            <span className="hidden md:block max-w-24 truncate">{(user as any)?.name}</span>
            <ChevronDown size={12} />
          </button>
          {userMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-44 bg-background border border-border rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="px-3 py-2 border-b border-border">
                <p className="text-sm font-medium truncate">{(user as any)?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(user as any)?.role === "admin" ? "Администратор" : "Менеджер"}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
              >
                <LogOut size={14} /> Выйти
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Dropdown portal — rendered outside header to avoid overflow clipping */}
      {openGroup && openGroupData && dropdownPos && (
        <div
          ref={dropdownRef}
          className="fixed min-w-52 bg-background border border-border rounded-xl shadow-xl z-[200] overflow-hidden py-1"
          style={{ top: dropdownPos.top, left: dropdownPos.left }}
        >
          {openGroupData.items.map((item) => {
            const isActive =
              location === item.href ||
              (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => { setOpenGroup(null); setDropdownPos(null); }}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2.5 text-sm transition-colors relative",
                  isActive
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground hover:bg-muted"
                )}
              >
                <item.icon
                  size={15}
                  className={isActive ? "text-primary" : "text-muted-foreground"}
                />
                <span className="flex-1">{item.label}</span>
                {item.badge !== undefined && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500 text-white min-w-5 text-center">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
