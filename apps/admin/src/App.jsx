import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { EmptyState, Toaster } from "@looq-store/shared/ui";
import { AdminProvider, useAdmin } from "./lib/context";
import { AssistantProvider } from "./assistant";
import { BootError, BootScreen } from "./components/auth/AuthFrame";
import Shell from "./components/Shell";
import { PageFallback } from "./components/common";
import { PlanGate } from "./components/billing/Plan";
import { useBilling } from "./lib/billing";
import "./a11y.css";

const Login = lazy(() => import("./pages/auth/Login"));
const Forgot = lazy(() => import("./pages/auth/Forgot"));
const Reset = lazy(() => import("./pages/auth/Reset"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Products = lazy(() => import("./pages/Products"));
const Orders = lazy(() => import("./pages/Orders"));
const Source = lazy(() => import("./pages/Source"));
const Mapping = lazy(() => import("./pages/Mapping"));
const StorefrontPage = lazy(() => import("./pages/StorefrontPage"));
const Branding = lazy(() => import("./pages/Branding"));
const Homepage = lazy(() => import("./pages/Homepage"));
const Ads = lazy(() => import("./pages/Ads"));
const Import = lazy(() => import("./pages/Import"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const AuthSettings = lazy(() => import("./pages/settings/AuthSettings"));
const Users = lazy(() => import("./pages/settings/Users"));
const StoreSettings = lazy(() => import("./pages/settings/StoreSettings"));
const OrderModes = lazy(() => import("./pages/settings/OrderModes"));
const Integrations = lazy(() => import("./pages/settings/Integrations"));
const System = lazy(() => import("./pages/System"));
const Traffic = lazy(() => import("./pages/Traffic"));
const PlanPage = lazy(() => import("./components/billing/Plan").then((m) => ({ default: m.PlanPage })));

function AdminOnly({ children }) {
  const { isAdmin } = useAdmin();
  if (isAdmin) return children;
  return <EmptyState title="Admins only" description="Only store admins can change these settings." actionLabel="Go to dashboard" onAction={() => window.location.assign("/")} />;
}

/**
 * The platform owner's dashboard lives on its own host, admin.looqstore.com (VITE_OWNER_HOST overrides it for other domains).
 * It is never shown on a shop's admin address. For local development, localhost also shows it at /system.
 */
const OWNER_HOST = (import.meta.env.VITE_OWNER_HOST || "admin.looqstore.com").toLowerCase();
export function isOwnerDashboard() {
  if (typeof window === "undefined") return false;
  const { hostname, pathname } = window.location;
  if (hostname.toLowerCase() === OWNER_HOST) return true;
  return (hostname === "localhost" || hostname === "127.0.0.1") && pathname.startsWith("/system");
}

function Gate() {
  const { boot } = useAdmin();
  if (boot === "checking") return <BootScreen />;
  if (boot === "error") return <BootError />;
  if (boot !== "ready") {
    // signed out: only the auth screens exist; any other URL lands on sign-in and is kept for after login
    return (
      <Suspense fallback={<BootScreen />}>
        <Routes>
          <Route path="/forgot" element={<Forgot />} />
          <Route path="/reset" element={<Reset />} />
          <Route path="*" element={<Login />} />
        </Routes>
      </Suspense>
    );
  }
  return <SignedIn />;
}

/** Signed in. On the hosted service a shop must pay for its plan (₹199/month, paid upfront) before anything else. */
function SignedIn() {
  const { status, blocking } = useBilling();
  if (status === "loading" || status === "idle") return <BootScreen />;
  if (blocking) return <PlanGate />;
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl p-8"><PageFallback /></div>}>
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/forgot" element={<Navigate to="/" replace />} />
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="orders" element={<Orders />} />
          <Route path="source" element={<Source />} />
          <Route path="source/mapping" element={<Mapping />} />
          <Route path="homepage" element={<Homepage />} />
          <Route path="storefront" element={<StorefrontPage />} />
          <Route path="branding" element={<Branding />} />
          <Route path="ads" element={<Ads />} />
          <Route path="import" element={<Import />} />
          <Route path="settings" element={<Navigate to="/settings/auth" replace />} />
          <Route path="settings/auth" element={<AdminOnly><AuthSettings /></AdminOnly>} />
          <Route path="settings/users" element={<AdminOnly><Users /></AdminOnly>} />
          <Route path="settings/store" element={<AdminOnly><StoreSettings /></AdminOnly>} />
          <Route path="settings/orders" element={<AdminOnly><OrderModes /></AdminOnly>} />
          <Route path="settings/integrations" element={<AdminOnly><Integrations /></AdminOnly>} />
          <Route path="settings/billing" element={<PlanPage />} />
          <Route path="*" element={<EmptyState title="Page not found" description="That page doesn't exist." actionLabel="Go to dashboard" onAction={() => window.location.assign("/")} />} />
        </Route>
        <Route path="/index.html" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  // the owner dashboard is its own world: no shop session, no shop screens, no shop boot requests
  if (isOwnerDashboard()) {
    // two owner pages, no router needed: the overview, and looqstore.com's visitor numbers at /traffic
    const Page = /\/traffic\/?$/.test(window.location.pathname) ? Traffic : System;
    return <Suspense fallback={<BootScreen />}><Page /></Suspense>;
  }
  return (
    <BrowserRouter>
      <AdminProvider>
        <AssistantProvider>
          <Gate />
        </AssistantProvider>
        <Toaster />
      </AdminProvider>
    </BrowserRouter>
  );
}
