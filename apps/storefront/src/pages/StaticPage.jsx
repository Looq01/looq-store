import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { DEFAULT_PAGES, STORE_PAGE_KEYS, STORE_PAGE_TITLES } from "@looq-store/shared";
import { useStore } from "../store/StoreProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import Markdown, { fillPage, hasTitle } from "../lib/markdown";
import NotFound from "./NotFound";

/** Owner-written Markdown (config.pages) or the shared placeholder text, with {{store_name}}-style fields filled in. */
export function pageBody(config, key) {
  const own = config.pages?.[key];
  const md = typeof own === "string" && own.trim() ? own : DEFAULT_PAGES[key];
  const c = config.contact || {};
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return fillPage(md, {
    store_name: config.storeName,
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
