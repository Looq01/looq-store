import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { DEFAULT_PAGES, DEFAULT_STOREFRONT, STORE_PAGE_KEYS, STORE_PAGE_TITLES } from "@looq-store/shared";
import { useStore } from "../store/StoreProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import Markdown, { fillPage, hasTitle } from "../lib/markdown";
import NotFound from "./NotFound";

/**
 * The shared placeholder pages, made fit for a shopper when the owner has set nothing: "About" there is an instruction to
 * the owner, and a sentence whose only contact field is empty gets dropped whole (which emptied the returns page).
 */
function defaultBody(key, config) {
  const c = config.contact || {};
  if (key === "about") {
    const tagline = config.tagline && config.tagline !== DEFAULT_STOREFRONT.tagline ? `\n\n{{tagline}}` : "";
    return `# About {{store_name}}${tagline}\n\n[Browse the shop](/shop)`;
  }
  let md = DEFAULT_PAGES[key];
  if (!c.email) md = md.replaceAll(" at {{contact_email}}", "");
  if (key === "contact" && !c.email && !c.phone && !c.address) md += "\n\nContact details haven't been added yet. For an order you've already placed, use [Track order](/track).";
  return md;
}

/** Owner-written Markdown (config.pages) or the default text, with {{store_name}}-style fields filled in. */
export function pageBody(config, key) {
  const own = config.pages?.[key];
  const c = config.contact || {};
  const md = typeof own === "string" && own.trim() ? own : defaultBody(key, config);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return fillPage(md, {
    store_name: config.storeName,
    tagline: config.tagline,
    contact_email: c.email,
    contact_phone: c.phone,
    contact_address: c.address,
    contact_hours: c.hours,
    site_url: origin,
  });
}

export default function StaticPage() {
  const { slug } = useParams();
  const { config } = useStore();
  const known = STORE_PAGE_KEYS.includes(slug);
  const md = useMemo(() => (known ? pageBody(config, slug) : ""), [known, config, slug]);
  usePageTitle(known ? STORE_PAGE_TITLES[slug] : undefined);
  if (!known) return <NotFound />;
  return (
    <Container className="py-10 sm:py-14">
      <article className="mx-auto max-w-2xl">
        {!hasTitle(md) && <h1 className="mb-4 text-[30px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[38px] sm:leading-[46px]">{STORE_PAGE_TITLES[slug]}</h1>}
        <Markdown source={md} />
      </article>
    </Container>
  );
}
