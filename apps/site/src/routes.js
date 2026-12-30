// Which page a URL is. Pure (no React, no window), so the server render, the client and the build scripts all agree.
import { getPost, POSTS } from "./blog/lib.js";
import { PAGES } from "./pagesMeta.js";

export const LEGAL_PATHS = { "/privacy": "privacy", "/terms": "terms" };

/** "/blog/?x=1#y" -> "/blog" */
export function normalizePath(url) {
  const p = String(url || "/").split(/[?#]/)[0].replace(/\/+$/, "");
  return p.startsWith("/") ? p : p ? `/${p}` : "/";
}

export function resolveRoute(url) {
  const path = normalizePath(url);
  if (path === "/") return { name: "home", path };
  if (path === "/signup") return { name: "signup", path };
  if (path === "/checkout") return { name: "checkout", path };
  if (LEGAL_PATHS[path]) return { name: "legal", path, page: LEGAL_PATHS[path] };
  if (path === "/blog") return { name: "blog", path };
  if (Object.hasOwn(PAGES, path)) return { name: "page", path, page: PAGES[path] };
  const m = path.match(/^\/blog\/([^/]+)$/);
  if (m) {
    let slug = m[1];
    try { slug = decodeURIComponent(slug); } catch { /* keep as is */ }
    const post = getPost(slug);
    if (post) return { name: "post", path, post };
  }
  return { name: "notfound", path };
}

/** Every page that gets a static HTML file at build time. */
export const allRoutes = () => ["/", ...Object.keys(PAGES), "/blog", ...POSTS.map((p) => `/blog/${p.slug}`), "/privacy", "/terms", "/signup", "/checkout"].map(resolveRoute);
