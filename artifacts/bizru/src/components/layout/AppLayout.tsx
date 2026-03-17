import { ReactNode, useEffect } from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { useGetMe } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { useLocation } from "wouter";

export function AppLayout({ children }: { children: ReactNode }) {
  const [, navigate] = useLocation();
  const { data: user, isLoading, isError } = useGetMe({
    query: { retry: false }
  });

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

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <div className="flex-1 ml-64 flex flex-col min-h-screen overflow-hidden">
        <Header />
        <main className="flex-1 p-8 overflow-y-auto page-enter">
          {children}
        </main>
      </div>
    </div>
  );
}
