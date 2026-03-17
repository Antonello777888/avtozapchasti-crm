import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/AppLayout";

// Pages
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";

// Orders
import Orders from "@/pages/orders/index";
import OrderDetail from "@/pages/orders/[id]";

// Warehouse
import Products from "@/pages/warehouse/products";
import Stock from "@/pages/warehouse/stock";
import Receipts from "@/pages/warehouse/receipts";
import Movements from "@/pages/warehouse/movements";

// Clients & Suppliers
import Clients from "@/pages/clients/index";
import Suppliers from "@/pages/suppliers/index";

// Finance
import Finance from "@/pages/finance/index";

// Supplier Orders
import SupplierOrders from "@/pages/supplier-orders/index";

// Reports
import Reports from "@/pages/reports/index";
import SalaryReport from "@/pages/reports/salary";

// Admin
import Modules from "@/pages/admin/modules";
import Users from "@/pages/admin/users";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function ProtectedRoutes() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/dashboard" component={Dashboard} />

        {/* Orders */}
        <Route path="/orders" component={Orders} />
        <Route path="/orders/:id" component={OrderDetail} />

        {/* Warehouse */}
        <Route path="/warehouse/products" component={Products} />
        <Route path="/warehouse/stock" component={Stock} />
        <Route path="/warehouse/receipts" component={Receipts} />
        <Route path="/warehouse/movements" component={Movements} />

        {/* CRM */}
        <Route path="/clients" component={Clients} />
        <Route path="/suppliers" component={Suppliers} />

        {/* Finance */}
        <Route path="/finance" component={Finance} />

        {/* Supplier orders */}
        <Route path="/supplier-orders" component={SupplierOrders} />

        {/* Reports */}
        <Route path="/reports" component={Reports} />
        <Route path="/reports/salary" component={SalaryReport} />

        {/* Admin */}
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
      <Route component={ProtectedRoutes} />
    </Switch>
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
