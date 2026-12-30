// Tells IndexNow search engines (Bing and others; Google does not take part) which pages of the marketing site changed.
//   node scripts/indexnow.mjs plan   before `wrangler deploy`: compare the new build with what is live, save the changed URLs
//   node scripts/indexnow.mjs send   after a successful deploy: submit them
// Add --dry-run to `plan` to only print the list. It never fails a deploy: problems are warnings and the exit code stays 0.
// Set INDEXNOW=0 to switch it off. No dependencies.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "apps", "site");
const dist = join(site, "dist");
const stateFile = join(root, "node_modules", ".cache", "looq-indexnow.json");
const ENDPOINT = "https://api.indexnow.org/indexnow";

const get = (url) => fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000), headers: { "user-agent": "looq-indexnow" } });
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
const readState = () => { try { return JSON.parse(readFileSync(stateFile, "utf8")); } catch { return {}; } };
const writeState = (s) => { mkdirSync(dirname(stateFile), { recursive: true }); writeFileSync(stateFile, JSON.stringify(s, null, 2)); };

/* What a search engine would notice: title, description, robots, canonical, structured data, the visible text,
   links and images. Markup, class names and hashed build file names are ignored, so a restyle or rebuild is not a change. */
function fingerprint(html) {
  const one = (re) => html.match(re)?.[1] ?? "";
  const head = [
    one(/<title>([\s\S]*?)<\/title>/i),
    one(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i),
    one(/<meta[^>]+name="robots"[^>]+content="([^"]*)"/i),
    one(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i),
    ...[...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]),
  ];
  const body = (html.match(/<body[\s\S]*<\/body>/i)?.[0] ?? "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(?:a|img|source|video)\b[^>]*>/gi, (tag) => ` ${[...tag.matchAll(/\s(?:href|src|alt|poster)="([^"]*)"/gi)].map((m) => m[1]).join(" ")} `)
    .replace(/<[^>]+>/g, " ");
  return [...head, body].join("\n").replace(/(\/assets\/[^\s"]+?)-[\w-]{8}(\.\w+)/g, "$1$2").replace(/\s+/g, " ").trim();
}

async function changedUrls() {
  const next = locs(readFileSync(join(dist, "sitemap.xml"), "utf8"));
  if (!next.length) throw new Error("the built sitemap.xml has no URLs");
  const origin = new URL(next[0]).origin;
  const changed = [];
  let unknown = 0;
  await Promise.all(next.map(async (url) => {
    const path = new URL(url).pathname;
    try {
      const res = await get(url);
      if ([301, 308, 404, 410].includes(res.status)) return changed.push(url); // new page
      if (res.status !== 200) return unknown++;
      const file = join(dist, path === "/" ? "index.html" : `${path.slice(1)}.html`);
      if (fingerprint(await res.text()) !== fingerprint(readFileSync(file, "utf8"))) changed.push(url);
    } catch { unknown++; }
  }));
  // pages that are live today but gone from the new sitemap: engines should hear about removals too
  const live = await get(`${origin}/sitemap.xml`);
  if (live.status === 200) changed.push(...locs(await live.text()).filter((u) => new URL(u).origin === origin && !next.includes(u)));
  if (unknown) console.warn(`indexnow: could not compare ${unknown} page(s) with the live site; leaving them out`);
  return { host: new URL(origin).host, urls: changed.sort() };
}

async function plan(dryRun) {
  const { unsent = [] } = readState();
  if (!dryRun) writeState({ unsent }); // a failed plan must never leave an older list to be sent
  const { host, urls } = await changedUrls();
  console.log(urls.length ? `indexnow: ${urls.length} changed URL(s):\n  ${urls.join("\n  ")}` : "indexnow: no page changed");
  if (!dryRun) writeState({ unsent, host, urls });
}

function findKey() {
  for (const name of readdirSync(join(site, "public"))) {
    const key = name.match(/^([0-9a-f]{32})\.txt$/)?.[1];
    if (key && readFileSync(join(site, "public", name), "utf8").trim() === key) return key;
  }
  throw new Error("no key file (<32 hex characters>.txt containing its own name) in apps/site/public");
}

async function send() {
  const state = readState();
  const urlList = [...new Set([...(state.unsent ?? []), ...(state.urls ?? [])])];
  const host = state.host;
  if (!urlList.length || !host) return console.log("indexnow: nothing to send");
  // Only the site this repository deploys: a fork with its own domain must not submit looqstore.com URLs.
  if (!readFileSync(join(site, "wrangler.jsonc"), "utf8").includes(`"${host}"`)) return console.log(`indexnow: ${host} is not a domain of this Worker, nothing sent`);
  try {
    const key = findKey();
    const keyLocation = `https://${host}/${key}.txt`;
    const served = await get(keyLocation);
    if (served.status !== 200 || (await served.text()).trim() !== key) throw new Error(`${keyLocation} is not being served yet`);
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key, keyLocation, urlList }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status !== 200 && res.status !== 202) throw new Error(`${ENDPOINT} answered ${res.status}`);
    console.log(`indexnow: submitted ${urlList.length} URL(s), HTTP ${res.status}`);
    rmSync(stateFile, { force: true });
  } catch (e) {
    writeState({ unsent: urlList, host });
    throw e;
  }
}

const [command, flag] = process.argv.slice(2);
try {
  if (process.env.INDEXNOW === "0") console.log("indexnow: off (INDEXNOW=0)");
  else if (command === "plan" && existsSync(join(dist, "sitemap.xml"))) await plan(flag === "--dry-run");
  else if (command === "send") await send();
  else console.warn("indexnow: usage: node scripts/indexnow.mjs plan [--dry-run] | send   (plan needs a built apps/site/dist)");
} catch (e) {
  console.warn(`indexnow: skipped, the deploy is not affected (${e instanceof Error ? e.message : e})`);
}
