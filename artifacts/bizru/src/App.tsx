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
import ProductDetail from "@/pages/warehouse/product-detail";
import Stock from "@/pages/warehouse/stock";
import Receipts from "@/pages/warehouse/receipts";
import ReceiptDetail from "@/pages/warehouse/receipt-detail";
import Movements from "@/pages/warehouse/movements";
import Writeoffs from "@/pages/warehouse/writeoffs";

// Clients & Suppliers
import Clients from "@/pages/clients/index";
import ClientDetail from "@/pages/clients/[id]";
import Suppliers from "@/pages/suppliers/index";

// Finance
import Finance from "@/pages/finance/index";

// Supplier Orders
import SupplierOrders from "@/pages/supplier-orders/index";
import SupplierOrderDetail from "@/pages/supplier-orders/[id]";

// Reports
import Reports from "@/pages/reports/index";
import SalaryReport from "@/pages/reports/salary";

// References (Справочники)
import References from "@/pages/references/index";
import Organizations from "@/pages/references/organizations";
import Warehouses from "@/pages/references/warehouses";
import Units from "@/pages/references/units";

// Settings
import Settings from "@/pages/settings";

// Admin
import Modules from "@/pages/admin/modules";
import Users from "@/pages/admin/users";
import Trash from "@/pages/admin/trash";
import DeleteRequests from "@/pages/admin/delete-requests";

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
        <Route path="/warehouse/products/:id" component={ProductDetail} />
        <Route path="/warehouse/stock" component={Stock} />
        <Route path="/warehouse/receipts" component={Receipts} />
        <Route path="/warehouse/receipts/:id" component={ReceiptDetail} />
        <Route path="/warehouse/movements" component={Movements} />
        <Route path="/warehouse/writeoffs" component={Writeoffs} />

        {/* CRM */}
        <Route path="/clients" component={Clients} />
        <Route path="/clients/:id" component={ClientDetail} />
        <Route path="/suppliers" component={Suppliers} />
        {/* Finance */}
        <Route path="/finance" component={Finance} />

        {/* Supplier orders */}
        <Route path="/supplier-orders" component={SupplierOrders} />
        <Route path="/supplier-orders/:id" component={SupplierOrderDetail} />

        {/* Reports */}
        <Route path="/reports" component={Reports} />
        <Route path="/reports/salary" component={SalaryReport} />

        {/* References */}
        <Route path="/references" component={References} />
        <Route path="/references/organizations" component={Organizations} />
        <Route path="/references/warehouses" component={Warehouses} />
        <Route path="/references/units" component={Units} />

        {/* Settings */}
        <Route path="/settings" component={Settings} />

        {/* Admin */}
        <Route path="/admin/modules" component={Modules} />
        <Route path="/admin/users" component={Users} />
        <Route path="/admin/delete-requests" component={DeleteRequests} />
        <Route path="/admin/trash" component={Trash} />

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
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/+$/, "") || undefined}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
