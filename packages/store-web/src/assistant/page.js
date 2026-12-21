/** The product currently on screen (set by the product page) so the assistant can answer "is this good for X?". Id only. */
let productId = "";
export const setPageProductId = (id) => { productId = id || ""; };
export const getPageProductId = () => productId;
import { useEffect } from "react";
export function useAssistantProduct(product) {
  const id = product?.id || "";
  useEffect(() => { setPageProductId(id); return () => setPageProductId(""); }, [id]);
}
