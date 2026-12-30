/** Pagination, text parity with the app, images, icons and titles. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fakeApi, get, product } from "./harness.mjs";

const host = "paidshop.looqstore.com";
const many = Array.from({ length: 50 }, (_, i) => product(i + 1)); // three pages of 24
const at = (path, opts) => get(host, path, fakeApi({ products: many, ...opts }));
const titles = (res) => [...res.text.matchAll(/href="\/product\/(test-item-\d+)"/g)].map((m) => m[1]);
const range = (from, to) => many.slice(from - 1, to).map((p) => p.handle);

for (const [base, name] of [["/shop", "Shop"], ["/c/beauty", "Beauty"]]) {
  test(`${base} is paginated`, async () => {
    const one = await at(base);
    assert.equal(one.title, `${name} — Paid Shop`);
    assert.equal(one.canonical, `https://${host}${base}`);
    assert.deepEqual(titles(one), range(1, 24));
    assert.match(one.text, new RegExp(`<a href="${base}\\?page=2" rel="next"`));
    assert.doesNotMatch(one.text, /rel="prev"/);

    const two = await at(`${base}?page=2`);
    assert.equal(two.title, `${name} — Page 2 — Paid Shop`);
    assert.equal(two.canonical, `https://${host}${base}?page=2`);
    assert.deepEqual(titles(two), range(25, 48));
    assert.match(two.text, new RegExp(`<a href="${base}" rel="prev"`));
    assert.match(two.text, new RegExp(`<a href="${base}\\?page=3" rel="next"`));

    const three = await at(`${base}?page=3`);
    assert.deepEqual(titles(three), range(49, 50));
    assert.doesNotMatch(three.text, /rel="next"/);

    const past = await at(`${base}?page=4`);
    assert.equal(past.status, 404);
    assert.ok(past.noindexHeader);
  });

  test(`${base}: sorted and filtered URLs are canonical to the plain list`, async () => {
    for (const query of ["?sort=price-asc", "?sort=price-asc&page=2", "?brand=x&page=9", "?attr.Size=M", "?page=1", "?page=0", "?page=abc"]) {
      const res = await at(base + query);
      assert.equal(res.status, 200, query);
      assert.equal(res.canonical, `https://${host}${base}`, query);
    }
    // tracking parameters are not filters
    assert.equal((await at(`${base}?utm_source=x&page=2`)).canonical, `https://${host}${base}?page=2`);
  });
}

test("a sheet that cannot be read does not turn page 2 into a 404", async () => {
  const res = await at("/shop?page=2", { live: false });
  assert.equal(res.status, 200);
});

test("each page is cached on its own", async (t) => {
  const store = new Map();
  globalThis.caches = { default: { match: async (req) => store.get(req.url)?.clone(), put: async (req, res) => { store.set(req.url, res); } } };
  t.after(() => { delete globalThis.caches; });
  const one = await at("/shop");
  const two = await at("/shop?page=2");
  assert.notEqual(one.canonical, two.canonical);
  assert.equal((await at("/shop?page=2")).headers.get("x-looq-cache"), "hit");
  assert.equal((await at("/shop?sort=newest")).canonical, one.canonical);
});

test("private pages are titled as the app titles them", async () => {
  const src = new URL("../../src/pages/", import.meta.url);
  const source = readdirSync(src, { recursive: true }).filter((f) => f.endsWith(".jsx")).map((f) => readFileSync(new URL(String(f).replaceAll("\\", "/"), src), "utf8")).join("\n");
  const paths = { "/cart": "Your cart", "/track": "Track your order", "/account": "My account", "/wishlist": "Wishlist", "/login": "Log in", "/signup": "Create account", "/verify": "Verify email", "/forgot": "Forgot password", "/reset": "Reset password", "/checkout": "Checkout", "/order/1": "Order status", "/order/1/confirmed": "Order confirmed", "/auth/callback": "Signing you in" };
  for (const [path, title] of Object.entries(paths)) {
    assert.equal((await at(path)).title, `${title} — Paid Shop`, path);
    assert.ok(source.includes(`usePageTitle("${title}")`), `the app no longer uses "${title}"`);
  }
});

test("home says what the app's hero says", async () => {
  const res = await at("/");
  assert.match(res.text, /<h1[^>]*>New at Paid Shop<\/h1>/);
  assert.doesNotMatch(res.text, /Find something you|delivered to your door/);
  assert.match(res.text, />Shop all 50 products<\/a>/);
  assert.match(res.text, />More new arrivals<\/h2>/);

  const own = await at("/", { config: { hero: { title: "Our own headline", subtitle: "Our own line" }, tagline: "Our tagline" } });
  assert.match(own.text, /<h1[^>]*>Our own headline<\/h1>/);
  assert.match(own.text, /Our own line/);

  const custom = await at("/", { config: { home: { sections: [{ id: "a", type: "products", title: "Fresh picks", props: { source: "new", limit: 4 } }] } } });
  assert.match(custom.text, /<h1[^>]*>Paid Shop<\/h1>/); // no hero section: the shop's name
  assert.match(custom.text, />Fresh picks<\/h2>/);
});

test("product lists name their pictures", async () => {
  const res = await at("/shop");
  assert.doesNotMatch(res.text, /alt=""/);
  assert.match(res.text, /<img src="https:\/\/images\.example\/1\.jpg" alt="Test item 1"/);
});

test("product page: the app's words for stock and the brand in the trail", async () => {
  const res = await at("/product/test-item-1", { products: [product(1, { brand: "Testbrand" })] });
  assert.doesNotMatch(res.text, /In stock/);
  assert.match(res.text, /href="\/shop\?brand=Testbrand"/);
  const gone = await at("/product/not-real-xyz");
  assert.equal(gone.status, 404);
  assert.match(gone.text, /It may have been removed or is no longer available\./);
});

test("the default legal pages render their emphasis, as the app does", async () => {
  const res = await at("/p/terms");
  assert.match(res.text, /<em>Placeholder text\. The store owner should review and edit these terms\.<\/em>/);
});

test("the home title is the shop and its top categories, within 60 characters", async () => {
  const { homeTitle } = await import("../title.js");
  assert.equal(homeTitle("Acme", ["Beauty", "Fashion"]), "Acme: Beauty, Fashion");
  assert.equal(homeTitle("Acme", []), "Acme");
  const long = homeTitle("Acme Trading Company", ["Electronics & Appliances", "Home, Kitchen and Dining", "Toys"]);
  assert.equal(long, "Acme Trading Company: Electronics & Appliances, Toys");
  assert.ok(long.length <= 60);
  assert.ok(homeTitle("A very long shop name that goes on and on and on past the limit of sixty", ["Toys"]).length <= 60);
  assert.equal(homeTitle("Acme", ["Beauty"], "  My own title "), "My own title");
  assert.equal((await at("/")).title, "Paid Shop: Beauty");
});

test("the owner's title and description win", async () => {
  const res = await at("/", { config: { seo: { homeTitle: "Hand-made soap in Pune", homeDescription: "Soap we make ourselves." } } });
  assert.equal(res.title, "Hand-made soap in Pune");
  assert.match(res.text, /<meta name="description" content="Soap we make ourselves\." \/>/);
});

test("favicon.ico is the shop's icon, or a default", async () => {
  const png = "data:image/png;base64,iVBORw0KGgo=";
  const own = await at("/favicon.ico", { config: { faviconUrl: png, logoUrl: "https://images.example/logo.png" } });
  assert.equal(own.status, 200);
  assert.equal(own.headers.get("content-type"), "image/png");

  const logo = await at("/favicon.ico", { config: { logoUrl: "https://images.example/logo.png" } });
  assert.equal(logo.status, 302);
  assert.equal(logo.headers.get("location"), "https://images.example/logo.png");

  const initial = await at("/favicon.ico");
  assert.equal(initial.headers.get("content-type"), "image/svg+xml");
  assert.match(initial.text, />P<\/text>/);
  assert.match(initial.headers.get("content-security-policy"), /sandbox/);

  for (const state of ["closed", "missing", "down"]) {
    const res = await at("/favicon.ico", { state });
    assert.equal(res.status, 200, state);
    assert.equal(res.headers.get("content-type"), "image/svg+xml", state);
  }
  assert.match((await at("/")).text, /<link rel="icon" href="\/favicon\.ico" \/>/);
});

test("a home page built without its categories is served but not cached", async (t) => {
  const store = new Map();
  globalThis.caches = { default: { match: async (req) => store.get(req.url)?.clone(), put: async (req, res) => { store.set(req.url, res); } } };
  t.after(() => { delete globalThis.caches; });
  const api = fakeApi({ products: many });
  const slow = { fetch: (req) => (new URL(req.url).pathname === "/api/categories/tree" ? Promise.reject(new Error("timeout")) : api.fetch(req)) };
  assert.equal((await get(host, "/", slow)).status, 200);
  assert.equal(store.size, 0);
  assert.equal((await get(host, "/", api)).title, "Paid Shop: Beauty");
  assert.equal(store.size, 1);
});
