import { Switch, Route, Redirect } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { Layout } from "@/components/layout/Layout";
import { AuthProvider, useAuth } from "@/context/AuthContext";

import Dashboard from "@/pages/dashboard";
import Orders from "@/pages/orders";
import OrderDetail from "@/pages/order-detail";
import InvoicePreviewPage from "@/pages/invoice-preview";
import Retailers from "@/pages/retailers";
import RetailerProfile from "@/pages/retailer-profile";
import RetailerStatementPage from "@/pages/retailer-statement";
import Khatabook from "@/pages/khatabook";
import MyBusiness from "@/pages/business";
import Analytics from "@/pages/analytics";
import SettingsPage from "@/pages/settings";
import ProfilePage from "@/pages/profile";
import ActivityPage from "@/pages/activity";
import SalesPage from "@/pages/sales";
import LandingPage from "@/pages/landing";
import LoginPage from "@/pages/login";
import SignupFlow from "@/pages/signup";
import ForgotPasswordPage from "@/pages/forgot-password";
import NotFound from "@/pages/not-found";
import AddProductPage from "@/pages/product-new";
import CategoriesPage from "@/pages/categories";
import CategoryDetailPage from "./pages/CategoryDetailPage";
import ConnectionRequestsPage from "@/pages/connection-requests";
import PaymentsPage from "@/pages/payments";
import TallyImportPage from "@/pages/tally-import";
import Gstr1Page from "@/pages/gstr1";

function AppLayout({ children }: { children: React.ReactNode }) {
  return <Layout>{children}</Layout>;
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, authLoaded } = useAuth();
  if (!authLoaded) return null;
  if (!user) return <Redirect to="/login" />;
  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      {/* Default Landing Page */}
      <Route path="/">
        <LandingPage />
      </Route>

      {/* Public Routes */}
      <Route path="/landing" component={LandingPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/signup" component={SignupFlow} />
      <Route path="/forgot-password" component={ForgotPasswordPage} />

      <Route path="/products/new">
        <PrivateRoute><AppLayout><AddProductPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/products/edit/:id">
        <PrivateRoute><AppLayout><AddProductPage /></AppLayout></PrivateRoute>
      </Route>

      {/* App Routes (Wrapped in Layout) */}
      <Route path="/dashboard">
        <PrivateRoute><AppLayout><Dashboard /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/activity">
        <PrivateRoute><AppLayout><ActivityPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/sales">
        <PrivateRoute><AppLayout><SalesPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/connection-requests">
        <PrivateRoute><AppLayout><ConnectionRequestsPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/categories">
        <PrivateRoute><AppLayout><CategoriesPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/categories/:categoryId">
        <PrivateRoute><CategoryDetailPage /></PrivateRoute>
      </Route>

      <Route path="/orders">
        <PrivateRoute><AppLayout><Orders /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/orders/:id">
        <PrivateRoute><AppLayout><OrderDetail /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/invoices/:invoiceId">
        <PrivateRoute><AppLayout><InvoicePreviewPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/retailers">
        <PrivateRoute><AppLayout><Retailers /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/retailers/:id">
        <PrivateRoute><AppLayout><RetailerProfile /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/khatabook">
        <PrivateRoute><AppLayout><Khatabook /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/khatabook/:retailerId">
        <PrivateRoute><AppLayout><RetailerStatementPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/business">
        <PrivateRoute><AppLayout><MyBusiness /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/analytics">
        <PrivateRoute><AppLayout><Analytics /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/profile">
        <PrivateRoute><AppLayout><ProfilePage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/settings">
        <PrivateRoute><AppLayout><SettingsPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/payments">
        <PrivateRoute><AppLayout><PaymentsPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/tally-import">
        <PrivateRoute><AppLayout><TallyImportPage /></AppLayout></PrivateRoute>
      </Route>

      <Route path="/gstr1">
        <PrivateRoute><AppLayout><Gstr1Page /></AppLayout></PrivateRoute>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider> {/* ✅ THIS FIXES YOUR ERROR */}
        <Router />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;