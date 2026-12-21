import { useEffect } from "react";

let pageTitle = null;
let storeName = "";

function apply() {
  document.title = pageTitle ? (storeName ? `${pageTitle} — ${storeName}` : pageTitle) : storeName || "Store";
}

/** Called by the store provider once branding is known. */
export function setStoreName(name) {
  storeName = name || "";
  apply();
}

/** Pages call this with their own title; the store name is appended automatically. */
export default function usePageTitle(title) {
  useEffect(() => {
    pageTitle = title || null;
    apply();
    return () => {
      pageTitle = null;
      apply();
    };
  }, [title]);
}

export function setMetaDescription(text) {
  let el = document.querySelector('meta[name="description"]');
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", "description");
    document.head.appendChild(el);
  }
  if (text) el.setAttribute("content", String(text).slice(0, 300));
}
