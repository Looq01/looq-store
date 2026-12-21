import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "@looq-store/shared/ui";
import StoreProvider from "./store/StoreProvider";
import WishlistProvider from "./store/WishlistProvider";
import AdsProvider from "./ads/AdsProvider";
import AuthProvider from "./auth/AuthProvider";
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
const OrderSummary = lazy(loaders.OrderSummary);
const TrackOrder = lazy(loaders.TrackOrder);
const StaticPage = lazy(loaders.StaticPage);
const NotFound = lazy(loaders.NotFound);
const Login = lazy(loaders.Login);
const Signup = lazy(loaders.Signup);
const Verify = lazy(loaders.Verify);
const Forgot = lazy(loaders.Forgot);
const Reset = lazy(loaders.Reset);
const Account = lazy(loaders.Account);
const AuthCallback = lazy(loaders.AuthCallback);

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <AuthProvider>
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
            <Route path="o" element={<OrderSummary />} />
            <Route path="order/:id/confirmed" element={<OrderConfirmed />} />
            <Route path="order/:id" element={<OrderStatus />} />
            <Route path="track" element={<TrackOrder />} />
            <Route path="login" element={<Login />} />
            <Route path="signup" element={<Signup />} />
            <Route path="verify" element={<Verify />} />
            <Route path="forgot" element={<Forgot />} />
            <Route path="reset" element={<Reset />} />
            <Route path="account" element={<Account />} />
            <Route path="auth/callback" element={<AuthCallback />} />
            <Route path="p/:slug" element={<StaticPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        <Toaster />
        </AdsProvider>
        </WishlistProvider>
        </AuthProvider>
      </StoreProvider>
    </BrowserRouter>
  );
}
