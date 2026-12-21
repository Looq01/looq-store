/** Shared domain types. Every CommerceSource adapter maps its native data into these shapes. */

export type Money = number; // whole currency units with up to 2 decimals (799 or 799.5)

export interface ProductOption {
  /** e.g. "Size", "Colour" */
  name: string;
  values: string[];
}

export interface Variant {
  id: string;
  sku?: string;
  /** Display label, e.g. "M / Black" or "One size". */
  label: string;
  /** Option name -> value, e.g. { Size: "M", Colour: "Black" } */
  options: Record<string, string>;
  price: Money;
  compareAtPrice?: Money;
  /** Units in stock. null = untracked (always available). */
  stock: number | null;
  weightGrams?: number;
  image?: string;
}

export interface Product {
  id: string;
  /** URL-safe unique key (Shopify "handle"). */
  handle: string;
  title: string;
  description?: string;
  brand?: string;
  category: string;
  subCategory?: string;
  productType?: string;
  gender?: string;
  tags: string[];
  status: "active" | "draft" | "archived";
  images: string[];
  options: ProductOption[];
  variants: Variant[];
  currency: string;
  /** Lowest variant price / its compare-at (derived). */
  price: Money;
  compareAtPrice?: Money;
  /** Sum of variant stock; null when any variant is untracked. */
  stock: number | null;
  material?: string;
  care?: string;
  seoTitle?: string;
  seoDescription?: string;
  /** Free-form category-specific attributes (columns prefixed attr: in sheets), e.g. { Fit: "Slim", Neckline: "Crew" } */
  attributes: Record<string, string>;
  isFeatured?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartLine {
  productId: string;
  variantId: string;
  qty: number;
}

export interface PricedLine extends CartLine {
  title: string;
  handle: string;
  image?: string;
  variantLabel?: string;
  unitPrice: Money;
  compareAtPrice?: Money;
  lineTotal: Money;
  available: boolean;
  /** Max purchasable qty (null = untracked). */
  maxQty: number | null;
}

export interface PricedCart {
  id: string;
  lines: PricedLine[];
  itemCount: number;
  subtotal: Money;
  shipping: Money;
  total: Money;
  currency: string;
}

export interface Address {
  fullName: string;
  phone: string;
  email?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export type OrderStatus = "pending" | "paid" | "processing" | "shipped" | "delivered" | "cancelled" | "refunded";
export const ORDER_STATUSES: OrderStatus[] = ["pending", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"];

export type PaymentMethod = "cod" | "mock" | "razorpay";

export interface OrderLine {
  productId: string;
  variantId: string;
  sku?: string;
  title: string;
  variantLabel?: string;
  image?: string;
  qty: number;
  unitPrice: Money;
  lineTotal: Money;
}

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  lines: OrderLine[];
  address: Address;
  paymentMethod: PaymentMethod;
  paymentStatus: "unpaid" | "paid" | "failed" | "refunded";
  paymentRef?: string;
  subtotal: Money;
  shipping: Money;
  total: Money;
  currency: string;
  delivery: "standard" | "express";
  createdAt: string;
  updatedAt: string;
}

/** What the PUBLIC API returns for an order: no address/phone/email beyond what the token holder already knows. */
export interface PublicOrder extends Omit<Order, "address"> {
  address: Pick<Address, "fullName" | "city" | "state" | "pincode" | "country">;
}

export interface SourceCapabilities {
  /** Catalogue can be read. */
  read: boolean;
  /** Orders / stock movements can be written back. false => checkout disabled. */
  write: boolean;
  /** Source pushes external changes (file watch, sheet polling/webhook) so the storefront refreshes live. */
  realtime: boolean;
  /** Products can be created/edited/imported through the admin (Mongo, Medusa). Sheets/Excel/CSV: edit the file instead. */
  catalogEdit: boolean;
}

export type SourceKind = "mongo" | "medusa" | "gsheet" | "excel" | "csv";

export interface SourceInfo {
  source: SourceKind;
  /** Short human label for the badge, e.g. "Google Sheet", "Excel", "CSV (read-only)", "Medusa", "MongoDB". */
  label: string;
  capabilities: SourceCapabilities;
  checkoutEnabled: boolean;
  checkoutDisabledReason?: string;
  /** false when required columns are missing (sheet/excel/csv): the catalogue is empty until fixed. */
  catalogLive: boolean;
  /** Count of validation errors+warnings from the last read (details: admin). */
  catalogIssues: number;
  paymentMethods: PaymentMethod[];
  currency: string;
  freeShippingOver: Money;
  shippingFlat: Money;
}

export interface ProductQuery {
  q?: string;
  category?: string;
  gender?: string;
  brand?: string;
  /** Fetch specific products by id or handle (wishlist). */
  ids?: string[];
  minPrice?: number;
  maxPrice?: number;
  sort?: "newest" | "price-asc" | "price-desc" | "featured";
  page?: number;
  limit?: number;
  /** admin only */
  includeInactive?: boolean;
}

export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  categories: { name: string; count: number }[];
}

export type StoreEvent =
  | { type: "product.updated"; productId?: string; at: string }
  | { type: "order.created"; orderId: string; at: string }
  | { type: "stock.changed"; productId: string; variantId?: string; stock: number | null; at: string };

/* ---------- validation report (connect screen) ---------- */
export type IssueSeverity = "error" | "warning";
export interface ValidationIssue {
  severity: IssueSeverity;
  code: string;
  message: string;
  /** Sheet/tab name or file name */
  sheet?: string;
  /** 1-based row number in the sheet (header = row 1) */
  row?: number;
  /** Column header (and letter) */
  column?: string;
}
export interface ValidationReport {
  /** No errors (warnings allowed). */
  ok: boolean;
  /** Required columns present => catalogue can go live (row-level errors only skip those rows). */
  live: boolean;
  source: SourceKind;
  rowCount: number;
  productCount: number;
  variantCount: number;
  columnsFound: string[];
  missingRequired: string[];
  unknownColumns: string[];
  issues: ValidationIssue[];
}

/* ---------- storefront customisation ---------- */
export interface FooterLink { label: string; href: string }
export interface FooterColumn { title: string; links: FooterLink[] }
export interface StorefrontConfig {
  storeName: string;
  tagline: string;
  logoUrl: string;
  /** Accent colour, must be a hex colour; defaults to looq red. */
  accent: string;
  hero: { eyebrow: string; title: string; subtitle: string; cta: string; imageUrl: string };
  announcement: string;
  /** Product grid spacing: compact | comfortable (default) | spacious. */
  layout: { density: "compact" | "comfortable" | "spacious" };
  footer: {
    columns: FooterColumn[]; // extra/custom columns; "Shop" and "Help" columns are generated automatically when empty
    legalLinks: FooterLink[];
    newsletter: boolean;
    copyright: string;
  };
  contact: { email: string; phone: string; address: string; hours: string };
  social: { instagram: string; facebook: string; x: string; youtube: string; pinterest: string };
  onboarded: boolean;
}
