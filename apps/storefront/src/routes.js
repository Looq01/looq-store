/** Route chunks in one place so links can warm them up (hover/focus) with the same import() the router uses. */
export const loaders = {
  Home: () => import("./pages/Home"),
  Listing: () => import("./pages/Listing"),
  Categories: () => import("./pages/Categories"),
  ProductDetail: () => import("./pages/ProductDetail"),
  Wishlist: () => import("./pages/Wishlist"),
  CartPage: () => import("./pages/CartPage"),
  Checkout: () => import("./pages/Checkout"),
  OrderConfirmed: () => import("./pages/OrderConfirmed"),
  OrderStatus: () => import("./pages/OrderStatus"),
  OrderSummary: () => import("./pages/OrderSummary"),
  TrackOrder: () => import("./pages/TrackOrder"),
  StaticPage: () => import("./pages/StaticPage"),
  NotFound: () => import("./pages/NotFound"),
  Login: () => import("./pages/auth/Login"),
  Signup: () => import("./pages/auth/Signup"),
  Verify: () => import("./pages/auth/Verify"),
  Forgot: () => import("./pages/auth/Forgot"),
  Reset: () => import("./pages/auth/Reset"),
  Account: () => import("./pages/auth/Account"),
  AuthCallback: () => import("./pages/auth/AuthCallback"),
};

const warmed = new Set();
export function prefetchRoute(name) {
  if (warmed.has(name) || !loaders[name]) return;
  warmed.add(name);
  loaders[name]().catch(() => warmed.delete(name));
}
