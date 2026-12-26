import { openContact, openSignup } from "./signupStore";
// In-page links without "#fragments" in the address bar. Links keep their real hrefs (/#pricing: good for crawlers, new tabs and other pages);
// on the page they point at, a click scrolls smoothly and leaves the URL clean. Arriving from another page with a hash scrolls there, then drops the hash.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clean = () => window.history.replaceState(null, "", window.location.pathname + window.location.search);
const samePath = (a, b) => (a.replace(/\/+$/, "") || "/") === (b.replace(/\/+$/, "") || "/");

function scrollTo(id, behavior, focus) {
  const el = id ? document.getElementById(id) : null;
  if (id && !el) return false;
  if (el) el.scrollIntoView({ behavior, block: "start" }); // honours the section's scroll-mt (fixed header offset)
  else window.scrollTo({ top: 0, behavior });
  if (el && focus) { // skip links: move keyboard focus too
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  }
  return true;
}

function onClick(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
  // "Contact us" links keep their mailto: href (no-JS fallback) but open the contact overlay on a plain click.
  if (a.hasAttribute("data-contact")) { e.preventDefault(); openContact(a); return; }
  let u;
  try { u = new URL(a.getAttribute("href"), window.location.href); } catch { return; }
  // Every "Get started" link keeps href="/signup" (crawlers, new tabs) but opens the sign-up overlay on a plain click.
  if (u.origin === window.location.origin && samePath(u.pathname, "/signup") && !samePath(window.location.pathname, "/signup")) { e.preventDefault(); openSignup(a); return; }
  if (u.origin !== window.location.origin || !samePath(u.pathname, window.location.pathname)) return;
  let id = u.hash.slice(1);
  try { id = decodeURIComponent(id); } catch { /* keep */ }
  if (!scrollTo(id, reduced() ? "auto" : "smooth", a.getAttribute("href") === "#main")) return;
  e.preventDefault();
  clean();
}

// Someone pastes /#pricing while already on this page: same document, so only hashchange fires.
function onHashChange() {
  let id = window.location.hash.slice(1);
  try { id = decodeURIComponent(id); } catch { /* keep */ }
  if (id && scrollTo(id, reduced() ? "auto" : "smooth", false)) clean();
}

/** Call once on the client. Returns a cleanup function. */
export function installHashLinks() {
  document.addEventListener("click", onClick);
  window.addEventListener("hashchange", onHashChange);
  const hash = window.location.hash.slice(1);
  if (hash) {
    let id = hash;
    try { id = decodeURIComponent(hash); } catch { /* keep */ }
    let touched = false;
    const touch = () => { touched = true; };
    const evs = ["wheel", "touchstart", "keydown", "mousedown"];
    evs.forEach((n) => window.addEventListener(n, touch, { once: true, passive: true }));
    const jump = () => { if (!touched) scrollTo(id, "instant", false); };
    clean();
    jump();
    // images and fonts can still move things once they load: go there once more, unless the reader has already started scrolling
    const t = setTimeout(jump, 400);
    return () => { clearTimeout(t); evs.forEach((n) => window.removeEventListener(n, touch)); document.removeEventListener("click", onClick); window.removeEventListener("hashchange", onHashChange); };
  }
  return () => { document.removeEventListener("click", onClick); window.removeEventListener("hashchange", onHashChange); };
}
