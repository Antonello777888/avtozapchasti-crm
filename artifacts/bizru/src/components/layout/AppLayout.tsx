import { ReactNode, useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";
import { Header } from "./Header";
import { useMe } from "@/lib/api";
import { Loader2 } from "lucide-react";
import { useLocation } from "wouter";

function getSidebarOpen(): boolean {
  try { return localStorage.getItem("sidebar_open") !== "false"; } catch { return true; }
}

export function AppLayout({ children }: { children: ReactNode }) {
  const [, navigate] = useLocation();
  const { data: user, isLoading, isError } = useMe();
  const [sidebarOpen, setSidebarOpen] = useState(getSidebarOpen);

  function collapseSidebar() {
    setSidebarOpen(false);
    localStorage.setItem("sidebar_open", "false");
  }
  function expandSidebar() {
    setSidebarOpen(true);
    localStorage.setItem("sidebar_open", "true");
  }

  useEffect(() => {
    if (!isLoading && (isError || !user)) {
      navigate("/login");
    }
  }, [isLoading, isError, user, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground animate-pulse">Загрузка платформы...</p>
      </div>
    );
  }

  if (isError || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
      </div>
    );
  }

  if (!sidebarOpen) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <TopNav onExpand={expandSidebar} />
        <div className="flex-1 flex flex-col min-h-screen overflow-hidden pt-12">
          <main className="flex-1 p-8 overflow-y-auto page-enter">
            {children}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar onCollapse={collapseSidebar} />
      <div className="flex-1 ml-64 flex flex-col min-h-screen overflow-hidden">
        <Header />
        <main className="flex-1 p-8 overflow-y-auto page-enter">
          {children}
        </main>
      </div>
    </div>
  );
}
