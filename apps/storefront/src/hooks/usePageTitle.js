import { useEffect } from "react";

let pageTitle = null;
let storeName = "";
let claimed = false; // until a page names itself, the title the server sent stays

function apply() {
  if (!claimed) return;
  document.title = pageTitle ? (storeName ? `${pageTitle} — ${storeName}` : pageTitle) : storeName || "Store";
}

/** Called by the store provider once branding is known. */
export function setStoreName(name) {
  storeName = name || "";
  apply();
}

/**
 * Pages call this with their own title; the store name is appended automatically.
 * `ready` false: the title is not known yet (still loading), so leave what is there.
 */
export default function usePageTitle(title, ready = true) {
  useEffect(() => {
    if (!ready) return undefined;
    claimed = true;
    pageTitle = title || null;
    apply();
    return () => {
      pageTitle = null;
      apply();
    };
  }, [title, ready]);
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
