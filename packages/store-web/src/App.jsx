import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "@looq-store/core/ui";
import StoreProvider from "./store/StoreProvider";
import WishlistProvider from "./store/WishlistProvider";
import Layout from "./components/Layout";

const Home = lazy(() => import("./pages/Home"));
const Listing = lazy(() => import("./pages/Listing"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const CartPage = lazy(() => import("./pages/CartPage"));
const Checkout = lazy(() => import("./pages/Checkout"));
const OrderConfirmed = lazy(() => import("./pages/OrderConfirmed"));
const OrderStatus = lazy(() => import("./pages/OrderStatus"));
const TrackOrder = lazy(() => import("./pages/TrackOrder"));
const StaticPage = lazy(() => import("./pages/StaticPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <WishlistProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="shop" element={<Listing />} />
            <Route path="c/:category" element={<Listing />} />
            <Route path="search" element={<Listing />} />
            <Route path="product/:handle" element={<ProductDetail />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="order/:id/confirmed" element={<OrderConfirmed />} />
            <Route path="order/:id" element={<OrderStatus />} />
            <Route path="track" element={<TrackOrder />} />
            <Route path="p/:slug" element={<StaticPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        <Toaster />
        </WishlistProvider>
      </StoreProvider>
    </BrowserRouter>
  );
}
