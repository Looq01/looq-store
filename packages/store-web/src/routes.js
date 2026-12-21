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
  TrackOrder: () => import("./pages/TrackOrder"),
  StaticPage: () => import("./pages/StaticPage"),
  NotFound: () => import("./pages/NotFound"),
};

const warmed = new Set();
export function prefetchRoute(name) {
  if (warmed.has(name) || !loaders[name]) return;
  warmed.add(name);
  loaders[name]().catch(() => warmed.delete(name));
}
