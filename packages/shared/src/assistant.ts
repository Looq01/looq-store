/** Shopping assistant contract: POST /api/assistant (also reachable as /store/assistant). Shared by store-web and the server. */
import type { ProductQuery } from "./types";

export type AssistantRole = "user" | "assistant";
export interface AssistantMessage { role: AssistantRole; content: string }

export type AssistantPage = "home" | "category" | "search" | "product" | "cart" | "wishlist" | "order" | "other";

/** Listing filters the assistant can read from / write to the storefront (same names as the catalogue query). */
export type AssistantFilters = Pick<ProductQuery, "q" | "category" | "collection" | "brand" | "color" | "size" | "tag" | "attrs" | "minPrice" | "maxPrice" | "minDiscount" | "minRating" | "inStock" | "sort">;

/** Only this leaves the browser besides the chat text: no names, addresses, emails or order data. */
export interface AssistantContext {
  page: AssistantPage;
  /** Product being viewed (product pages). */
  productId?: string;
  /** Active listing filters (category / search pages). */
  filters?: AssistantFilters;
  /** Product ids in the cart (ids only). */
  cartItemIds?: string[];
}

export interface AssistantRequest { messages: AssistantMessage[]; context: AssistantContext }

/** Actions are suggestions rendered as buttons; the shopper decides whether to run them. */
export type AssistantAction =
  | { type: "apply_filters"; payload: AssistantFilters }
  | { type: "open_product"; payload: { productId?: string; handle?: string } }
  | { type: "add_to_cart"; payload: { productId: string; variantId?: string; qty?: number } };

export interface AssistantResponse {
  reply: string;
  /** Product ids to show as cards (the storefront fetches them with GET /api/products?ids=). */
  products?: string[];
  actions?: AssistantAction[];
  /** Follow-up chips. */
  suggestions?: string[];
  /** "demo" = rule-based engine over the catalogue (no LLM configured). */
  mode: "llm" | "demo";
}

/* Names used by assistant.schemas.ts (zod) on the server. */
export type ChatMessage = AssistantMessage;
export type ShopperContext = AssistantContext;
export type ShopperRequest = AssistantRequest;
export type ShopperResponse = AssistantResponse;
export type ShopperAction = AssistantAction & { label?: string };
export type ShopperAssistantRequest = AssistantRequest;
export type ShopperAssistantResponse = AssistantResponse;
