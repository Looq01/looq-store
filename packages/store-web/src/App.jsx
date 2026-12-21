import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "@looq-store/core/ui";
import StoreProvider from "./store/StoreProvider";
import WishlistProvider from "./store/WishlistProvider";
import AdsProvider from "./ads/AdsProvider";
import Layout from "./components/Layout";
import { loaders } from "./routes";

const Home = lazy(loaders.Home);
const Listing = lazy(loaders.Listing);
const Categories = lazy(loaders.Categories);
const ProductDetail = lazy(loaders.ProductDetail);
const Wishlist = lazy(loaders.Wishlist);
const CartPage = lazy(loaders.CartPage);
const Checkout = lazy(loaders.Checkout);
const OrderConfirmed = lazy(loaders.OrderConfirmed);
const OrderStatus = lazy(loaders.OrderStatus);
const TrackOrder = lazy(loaders.TrackOrder);
const StaticPage = lazy(loaders.StaticPage);
const NotFound = lazy(loaders.NotFound);

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <WishlistProvider>
        <AdsProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="shop" element={<Listing />} />
            <Route path="c/*" element={<Listing />} />
            <Route path="categories" element={<Categories />} />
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
        </AdsProvider>
        </WishlistProvider>
      </StoreProvider>
    </BrowserRouter>
  );
}
