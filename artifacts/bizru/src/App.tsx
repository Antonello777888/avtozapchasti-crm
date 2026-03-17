import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/AppLayout";
import { useGetMe } from "@workspace/api-client-react";

// Pages
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Clients from "@/pages/crm/clients";
import Deals from "@/pages/crm/deals";
import Tasks from "@/pages/crm/tasks";
import Products from "@/pages/warehouse/products";
import Movements from "@/pages/warehouse/movements";
import Suppliers from "@/pages/warehouse/suppliers";
import Sales from "@/pages/pos/sales";
import NewSale from "@/pages/pos/new-sale";
import Reports from "@/pages/reports/index";
import Modules from "@/pages/admin/modules";
import Users from "@/pages/admin/users";

const queryClient = new QueryClient();

function ProtectedRoutes() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/crm/clients" component={Clients} />
        <Route path="/crm/deals" component={Deals} />
        <Route path="/crm/tasks" component={Tasks} />
        <Route path="/warehouse/products" component={Products} />
        <Route path="/warehouse/movements" component={Movements} />
        <Route path="/warehouse/suppliers" component={Suppliers} />
        <Route path="/pos/sales" component={Sales} />
        <Route path="/pos/new-sale" component={NewSale} />
        <Route path="/reports" component={Reports} />
        <Route path="/admin/modules" component={Modules} />
        <Route path="/admin/users" component={Users} />
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/" component={RedirectIfAuth} />
      <Route path="/:rest*" component={ProtectedRoutes} />
    </Switch>
  );
}

function RedirectIfAuth() {
  const [, navigate] = useLocation();
  const { data: user, isLoading } = useGetMe({ query: { retry: false } });
  useEffect(() => {
    if (!isLoading) {
      if (user) navigate("/dashboard");
      else navigate("/login");
    }
  }, [user, isLoading, navigate]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
