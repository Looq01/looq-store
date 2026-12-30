/** Who may be indexed. Run: node --test apps/storefront/worker/test/*.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeApi, get, product } from "./harness.mjs";

const products = [product(1), product(2)];
const PAGES = ["/", "/c/beauty", "/product/test-item-1"];

test("a paid shop with its own products is indexable", async (t) => {
  const host = "paidshop.looqstore.com";
  for (const path of [...PAGES, "/shop", "/categories"]) {
    await t.test(path, async () => {
      for (const method of ["GET", "HEAD"]) {
        const res = await get(host, path, fakeApi({ products }), { method });
        assert.equal(res.status, 200);
        assert.equal(res.headers.get("x-robots-tag"), null);
        if (method === "GET") {
          assert.equal(res.noindexMeta, false);
          assert.equal(res.canonical, `https://${host}${path}`);
        }
      }
    });
  }
  await t.test("sitemap.xml lists its products", async () => {
    const res = await get(host, "/sitemap.xml", fakeApi({ products }));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-robots-tag"), null);
    for (const p of products) assert.ok(res.text.includes(`<loc>https://${host}/product/${p.handle}</loc>`), p.handle);
    assert.ok(res.text.includes(`<loc>https://${host}/c/beauty</loc>`));
  });
  await t.test("robots.txt names the sitemap", async () => {
    const res = await get(host, "/robots.txt", fakeApi({ products }));
    assert.equal(res.status, 200);
    assert.match(res.text, new RegExp(`^Sitemap: https://${host}/sitemap\\.xml$`, "m"));
  });
});

const HIDDEN = [
  ["the demo shop", "demo.looqstore.com", { slug: "demo", products }],
  ["a shop on sample data", "sample.looqstore.com", { slug: "sample", sampleData: true, products }],
  ["an unpaid shop", "unpaid.looqstore.com", { state: "closed" }],
  ["an unknown shop", "nobody.looqstore.com", { state: "missing" }],
];
for (const [what, host, opts] of HIDDEN) {
  test(`${what} stays out of search`, async (t) => {
    for (const path of PAGES) {
      await t.test(path, async () => {
        const res = await get(host, path, fakeApi(opts));
        assert.ok(res.status < 500);
        assert.ok(res.noindexHeader, "X-Robots-Tag");
        assert.ok(res.noindexMeta, "meta robots");
      });
    }
    await t.test("no sitemap, and robots.txt does not name one", async () => {
      assert.equal((await get(host, "/sitemap.xml", fakeApi(opts))).status, 404);
      assert.doesNotMatch((await get(host, "/robots.txt", fakeApi(opts))).text, /Sitemap:/);
    });
  });
}

test("a sample shop stays noindex when a later API call fails", async () => {
  const api = fakeApi({ slug: "sample", sampleData: true, products });
  const flaky = { fetch: (req) => (new URL(req.url).pathname === "/api/tenant/public" ? api.fetch(req) : Promise.reject(new Error("down"))) };
  const res = await get("sample.looqstore.com", "/shop", flaky);
  assert.equal(res.status, 200);
  assert.ok(res.noindexHeader);
});

test("an unreachable API serves the plain shell, never a 500", async () => {
  for (const path of [...PAGES, "/shop?page=2", "/cart", "/sitemap.xml", "/robots.txt", "/favicon.ico", "/p/about"]) {
    const res = await get("paidshop.looqstore.com", path, fakeApi({ state: "down" }));
    assert.equal(res.status, 200, path);
  }
});

test("a shop that exists but is not open says so, with a log-in link", async () => {
  const res = await get("unpaid.looqstore.com", "/", fakeApi({ state: "closed" }));
  assert.equal(res.status, 200);
  assert.equal(res.title, "This shop isn&#39;t open yet");
  assert.match(res.text, /<h1[^>]*>This shop isn&#39;t open yet<\/h1>/);
  assert.match(res.text, /href="https:\/\/unpaid-admin\.looqstore\.com\/"[^>]*>Log in</);
  assert.doesNotMatch(res.text, /Nobody has a shop|make it yours|Open your own shop/);
});
