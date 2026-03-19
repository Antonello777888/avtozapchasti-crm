import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, Users, Package, ArrowRightLeft, Truck,
  ShoppingCart, BarChart3, Settings, ShieldCheck,
  Box, Wallet, ClipboardList, FileText, TrendingUp,
  Minus, BookOpen, Trash2, ClipboardX,
  PanelLeftOpen, LogOut, ChevronDown, MoreHorizontal,
} from "lucide-react";
import { useMe, useModules, useDeleteRequestsCount } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useRef, useState, useEffect, useLayoutEffect, useCallback } from "react";

interface TopNavProps {
  onExpand: () => void;
}

export function TopNav({ onExpand }: TopNavProps) {
  const [location, navigate] = useLocation();
  const { data: modules } = useModules();
  const { data: user } = useMe();
  const isAdmin = (user as any)?.role === "admin";
  const { data: drCount } = useDeleteRequestsCount();
  const pendingCount: number = isAdmin ? (drCount?.count ?? 0) : 0;

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(99);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const navWrapRef = useRef<HTMLDivElement>(null);
  // hidden measurement row — same items rendered off-screen
  const measureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node))
        setUserMenuOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target as Node))
        setMoreOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  function handleLogout() {
    const token = localStorage.getItem("auth_token");
    fetch(import.meta.env.BASE_URL.replace(/\/$/, "") + "/api/auth/logout", {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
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

  const navItems = [
    { href: "/", icon: LayoutDashboard, label: "Дашборд" },
    ...(isEnabled("orders")
      ? [
          { href: "/orders", icon: ShoppingCart, label: "Заказы" },
          { href: "/supplier-orders", icon: ClipboardList, label: "Поставщики" },
        ]
      : []),
    ...(isEnabled("warehouse")
      ? [
          { href: "/warehouse/products", icon: Package, label: "Товары" },
          { href: "/warehouse/stock", icon: Box, label: "Остатки" },
          { href: "/warehouse/receipts", icon: FileText, label: "Приходы" },
          { href: "/warehouse/writeoffs", icon: Minus, label: "Списания" },
          { href: "/warehouse/movements", icon: ArrowRightLeft, label: "Движения" },
        ]
      : []),
    ...(isEnabled("clients")
      ? [
          { href: "/clients", icon: Users, label: "Клиенты" },
          { href: "/suppliers", icon: Truck, label: "Поставщики (CRM)" },
        ]
      : []),
    ...(isEnabled("finance") ? [{ href: "/finance", icon: Wallet, label: "Финансы" }] : []),
    ...(isEnabled("reports")
      ? [
          { href: "/reports", icon: BarChart3, label: "Отчёты" },
          { href: "/reports/salary", icon: TrendingUp, label: "Зарплата" },
        ]
      : []),
    { href: "/references", icon: BookOpen, label: "Справочники" },
    ...(isAdmin
      ? [
          { href: "/settings", icon: Settings, label: "Настройки" },
          { href: "/admin/users", icon: ShieldCheck, label: "Пользователи" },
          {
            href: "/admin/delete-requests",
            icon: ClipboardX,
            label: "Запросы",
            badge: pendingCount > 0 ? pendingCount : undefined,
          },
          { href: "/admin/trash", icon: Trash2, label: "Корзина" },
        ]
      : []),
  ];

  // ── Measure how many items fit ──────────────────────────────
  const MORE_BTN_W = 64; // width reserved for "Ещё" button

  const recalculate = useCallback(() => {
    const wrap = navWrapRef.current;
    const measure = measureRef.current;
    if (!wrap || !measure) return;

    const available = wrap.clientWidth - MORE_BTN_W;
    const children = Array.from(measure.children) as HTMLElement[];
    let used = 0;
    let count = 0;
    for (const child of children) {
      const w = child.offsetWidth + 4; // 4px gap
      if (used + w > available) break;
      used += w;
      count++;
    }
    // If all items fit even with no "Ещё" button, show them all
    const totalW = children.reduce((s, c) => s + c.offsetWidth + 4, 0);
    setVisibleCount(totalW <= wrap.clientWidth ? navItems.length : count);
  }, [navItems.length]);

  useLayoutEffect(() => {
    const wrap = navWrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(recalculate);
    ro.observe(wrap);
    recalculate();
    return () => ro.disconnect();
  }, [recalculate]);

  const visibleItems = navItems.slice(0, visibleCount);
  const hiddenItems = navItems.slice(visibleCount);
  const hasHidden = hiddenItems.length > 0;
  const hiddenHasActive = hiddenItems.some(
    (item) => location === item.href || (item.href !== "/" && location.startsWith(item.href))
  );

  return (
    <header className="h-12 bg-sidebar text-sidebar-foreground border-b border-sidebar-border flex items-center gap-1 px-3 fixed top-0 left-0 right-0 z-40 shadow-sm">
      {/* Expand */}
      <button
        onClick={onExpand}
        className="p-1.5 rounded-lg text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors shrink-0"
        title="Открыть боковое меню"
      >
        <PanelLeftOpen size={17} />
      </button>

      {/* Brand */}
      <Link href="/" className="flex items-center gap-1.5 shrink-0 mr-2">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-primary to-blue-400 flex items-center justify-center text-white font-bold text-xs shadow-sm">
          <Box size={14} />
        </div>
        <span className="font-bold text-sm hidden sm:block">АвтоЗапчасти</span>
      </Link>

      {/* Hidden measurement row — off-screen, same text */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="absolute top-0 left-0 flex items-center gap-1 opacity-0 pointer-events-none whitespace-nowrap"
        style={{ visibility: "hidden" }}
      >
        {navItems.map((item) => (
          <span
            key={item.href}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap"
          >
            <item.icon size={13} />
            {item.label}
          </span>
        ))}
      </div>

      {/* Visible nav items */}
      <div ref={navWrapRef} className="flex-1 flex items-center gap-0.5 min-w-0 overflow-hidden">
        {visibleItems.map((item) => {
          const isActive =
            location === item.href || (item.href !== "/" && location.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 relative",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              )}
            >
              <item.icon size={13} />
              <span>{item.label}</span>
              {(item as any).badge !== undefined && (
                <span className="absolute -top-1 -right-1 text-[10px] font-bold px-1 py-0 rounded-full bg-amber-500 text-white min-w-4 text-center">
                  {(item as any).badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* "Ещё" button — OUTSIDE the overflow-hidden container */}
      {hasHidden && (
        <div ref={moreRef} className="relative shrink-0">
          <button
            onClick={() => setMoreOpen((p) => !p)}
            className={cn(
              "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors",
              hiddenHasActive
                ? "bg-primary text-primary-foreground"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            )}
          >
            <MoreHorizontal size={14} />
            <span>Ещё</span>
            <ChevronDown
              size={11}
              className={cn("transition-transform duration-150", moreOpen && "rotate-180")}
            />
          </button>

          {moreOpen && (
            <div className="absolute right-0 top-full mt-1 min-w-48 bg-background border border-border rounded-xl shadow-xl z-[100] overflow-hidden py-1">
              {hiddenItems.map((item) => {
                const isActive =
                  location === item.href || (item.href !== "/" && location.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 text-sm transition-colors relative",
                      isActive
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-foreground hover:bg-muted"
                    )}
                  >
                    <item.icon
                      size={15}
                      className={isActive ? "text-primary" : "text-muted-foreground"}
                    />
                    <span>{item.label}</span>
                    {(item as any).badge !== undefined && (
                      <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500 text-white min-w-5 text-center">
                        {(item as any).badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* User menu */}
      <div className="relative shrink-0" ref={userMenuRef}>
        <button
          onClick={() => setUserMenuOpen((p) => !p)}
          className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent transition-colors"
        >
          <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs">
            {(user as any)?.name?.charAt(0) || "U"}
          </div>
          <span className="hidden md:block max-w-20 truncate">{(user as any)?.name}</span>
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
  );
}
