import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@looq-store/shared/ui";
import { AdminProvider, useAdmin } from "./lib/context";
import KeyGate, { BootError, BootScreen } from "./components/KeyGate";
import Shell from "./components/Shell";
import { EmptyState } from "@looq-store/shared/ui";
import { PageFallback } from "./components/common";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Products = lazy(() => import("./pages/Products"));
const Orders = lazy(() => import("./pages/Orders"));
const Source = lazy(() => import("./pages/Source"));
const StorefrontPage = lazy(() => import("./pages/StorefrontPage"));
const Homepage = lazy(() => import("./pages/Homepage"));
const Ads = lazy(() => import("./pages/Ads"));
const Import = lazy(() => import("./pages/Import"));
const Onboarding = lazy(() => import("./pages/Onboarding"));

function Gate() {
  const { boot } = useAdmin();
  if (boot === "checking") return <BootScreen />;
  if (boot === "error") return <BootError />;
  if (boot !== "ready") return <KeyGate />;
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl p-8"><PageFallback /></div>}>
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="orders" element={<Orders />} />
          <Route path="source" element={<Source />} />
          <Route path="homepage" element={<Homepage />} />
          <Route path="storefront" element={<StorefrontPage />} />
          <Route path="ads" element={<Ads />} />
          <Route path="import" element={<Import />} />
          <Route path="*" element={<EmptyState title="Page not found" description="That page doesn't exist." actionLabel="Go to dashboard" onAction={() => window.location.assign("/")} />} />
        </Route>
        <Route path="/index.html" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AdminProvider>
        <Gate />
        <Toaster />
      </AdminProvider>
    </BrowserRouter>
  );
}
