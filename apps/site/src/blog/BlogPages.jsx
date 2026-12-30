import { ArrowRight, Clock } from "@phosphor-icons/react";
import { Container, CtaButton, Eyebrow } from "../ui";
import Shell from "../Shell";
import Inline from "./inline.jsx";
import { POSTS, fmtDate, headings, inlineText, isExternal, readingMinutes, relatedPosts, safeUrl } from "./lib.js";

const prose = "text-[18px] leading-[1.75] text-ink/90";

function Tags({ tags = [] }) {
  if (!tags.length) return null;
  return <ul className="flex flex-wrap gap-1.5" aria-label="Tags">{tags.map((t) => <li key={t} className="rounded-pill bg-tile px-2.5 py-1 text-caption font-semibold text-ink-muted">{t}</li>)}</ul>;
}

function Meta({ post }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-muted">
      <time dateTime={post.date}>{fmtDate(post.date)}</time>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden="true" />{readingMinutes(post)} min read</span>
    </p>
  );
}

function PostCard({ post }) {
  return (
    <article className="group relative flex flex-col rounded-[24px] border border-border bg-white p-6 transition-colors hover:border-ink focus-within:border-ink">
      {post.cover?.src && <img src={post.cover.src} alt={post.cover.alt} width="1200" height="630" loading="lazy" className="-mx-1 -mt-1 mb-5 aspect-[1200/630] h-auto w-[calc(100%+0.5rem)] rounded-[16px] object-cover" />}
      <Tags tags={post.tags?.slice(0, 3)} />
      <h2 className="mt-3 text-[22px] font-extrabold leading-[1.2] tracking-[-0.025em]">
        <a href={`/blog/${post.slug}`} className="after:absolute after:inset-0 after:rounded-[24px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ink">{inlineText(post.title)}</a>
      </h2>
      <p className="mt-2 flex-1 text-[15px] leading-6 text-ink-muted">{post.description}</p>
      <div className="mt-5 flex items-center justify-between gap-3">
        <Meta post={post} />
        <ArrowRight size={18} weight="bold" className="shrink-0 text-ink transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
    </article>
  );
}

export function BlogIndex() {
  return (
    <Shell>
      <section className="pb-20 pt-[120px] sm:pb-28 sm:pt-[150px]">
        <Container>
          <Eyebrow>Blog</Eyebrow>
          <h1 className="mt-3 max-w-[820px] text-[40px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[60px]">Selling online from a spreadsheet, with the numbers.</h1>
          <p className="mt-5 max-w-[640px] text-[18px] leading-8 text-ink-muted sm:text-[20px]">Plain guides and data for small sellers in India: what online selling really costs, how WhatsApp orders work, and how to start without a developer. Claims come with their sources.</p>
          {POSTS.length ? (
            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{POSTS.map((p) => <PostCard key={p.slug} post={p} />)}</div>
          ) : (
            <div className="mt-12 rounded-[24px] border border-dashed border-border bg-tile/50 p-8 sm:p-12">
              <p className="text-[24px] font-extrabold tracking-[-0.03em]">Posts are on the way.</p>
              <p className="mt-2 max-w-[520px] text-[16px] leading-7 text-ink-muted">The first guides are being written. Until then, see how looq store turns a Google Sheet, Excel or CSV file into a shop, or ask us anything.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <CtaButton href="/#how" icon={ArrowRight} data-cta="blog-how">See how it works</CtaButton>
                <CtaButton href="/#faq" variant="ghost" data-cta="blog-faq">Read the FAQ</CtaButton>
              </div>
            </div>
          )}
        </Container>
      </section>
    </Shell>
  );
}

function Blocks({ post }) {
  const heads = headings(post);
  let h = 0;
  return post.body.map((b, i) => {
    const [kind, v] = b;
    const I = (t) => <Inline text={t} sources={post.sources} />;
    switch (kind) {
      case "h2": return <h2 key={i} id={heads[h++].id} className="mt-14 scroll-mt-24 text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] sm:text-[34px]">{I(v)}</h2>;
      case "h3": return <h3 key={i} className="mt-9 scroll-mt-24 text-[22px] font-bold leading-[1.25] tracking-[-0.02em]">{I(v)}</h3>;
      case "p": return <p key={i} className={`mt-5 ${prose}`}>{I(v)}</p>;
      case "ul": return <ul key={i} className={`mt-5 list-disc space-y-2.5 pl-6 marker:text-accent-strong ${prose}`}>{v.map((x, j) => <li key={j} className="pl-1">{I(x)}</li>)}</ul>;
      case "ol": return <ol key={i} className={`mt-5 list-decimal space-y-2.5 pl-6 marker:font-semibold marker:text-accent-strong ${prose}`}>{v.map((x, j) => <li key={j} className="pl-1">{I(x)}</li>)}</ol>;
      case "quote": return <blockquote key={i} className="mt-8 border-l-4 border-accent pl-5 text-[21px] font-medium italic leading-[1.5] tracking-[-0.01em] text-ink">{I(v)}</blockquote>;
      case "callout": return <aside key={i} className="mt-8 rounded-card border border-border border-l-4 border-l-accent bg-tile p-5 text-[17px] leading-[1.7]"><p className="mb-1 text-label font-bold uppercase tracking-[0.12em] text-accent-strong">Note</p>{I(v)}</aside>;
      case "table": return (
        <div key={i} role="region" aria-label={v.caption ? inlineText(v.caption) : "Table"} tabIndex={0} className="mt-8 overflow-x-auto rounded-card border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
          <table className="w-full min-w-[540px] border-collapse text-left text-[15px] leading-6">
            {v.caption && <caption className="border-b border-border bg-white px-4 py-3 text-left text-[14px] font-semibold text-ink-muted">{I(v.caption)}</caption>}
            <thead><tr>{v.head.map((c, j) => <th key={j} scope="col" className="whitespace-nowrap border-b border-border bg-tile px-4 py-3 font-semibold text-ink">{I(c)}</th>)}</tr></thead>
            <tbody>{v.rows.map((r, j) => <tr key={j} className="border-b border-border last:border-0">{r.map((c, k) => k === 0 ? <th key={k} scope="row" className="px-4 py-3 font-semibold text-ink">{I(String(c))}</th> : <td key={k} className="px-4 py-3 text-ink/90">{I(String(c))}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
      case "stats": return (
        <dl key={i} className={`mt-8 grid gap-3 ${v.length === 1 ? "" : v.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
          {v.map((s, j) => (
            <div key={j} className="flex flex-col rounded-card bg-tile p-5">
              <dt className="order-2 mt-1 text-[15px] leading-6 text-ink-muted">{I(s.label)}</dt>
              <dd className="order-1 text-[38px] font-extrabold leading-none tracking-[-0.04em] text-ink">{s.value}</dd>
              {s.source && <dd className="order-3 mt-2 text-caption text-ink-muted">{I(s.source)}</dd>}
            </div>
          ))}
        </dl>
      );
      case "faq": return (
        <div key={i} className="mt-8 divide-y divide-border rounded-card border border-border">
          {v.map(([q, a], j) => <div key={j} className="p-5"><h3 className="text-[19px] font-bold leading-[1.3] tracking-[-0.015em]">{I(q)}</h3><p className="mt-2 text-[16px] leading-7 text-ink/90">{I(a)}</p></div>)}
        </div>
      );
      default: return null;
    }
  });
}

function Cta() {
  return (
    <section aria-labelledby="blog-cta" className="mt-16 rounded-[28px] bg-ink p-8 text-white sm:p-12">
      <h2 id="blog-cta" className="max-w-[560px] text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[36px]">Turn your Google Sheet, Excel or CSV into a store.</h2>
      <p className="mt-3 max-w-[520px] text-[16px] leading-7 text-white/70">looq store is open source. The hosted plan is ₹199 a month plus GST with no fee per order, or self-host it for free.</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <CtaButton href="/signup" variant="light" icon={ArrowRight} data-cta="post-signup">Get started</CtaButton>
        <CtaButton href="/pricing" variant="ghost" data-cta="post-pricing" className="!border-white/30 !bg-transparent !text-white hover:!border-white">Pricing</CtaButton>
        <CtaButton href="/#how" variant="ghost" data-cta="post-how" className="!border-white/30 !bg-transparent !text-white hover:!border-white">How it works</CtaButton>
      </div>
    </section>
  );
}

export function BlogPost({ post }) {
  const heads = headings(post);
  const related = relatedPosts(post);
  const authorUrl = post.author.url && safeUrl(post.author.url);
  return (
    <Shell>
      <article className="pb-20 pt-[110px] sm:pb-28 sm:pt-[130px]">
        <Container className="max-w-[1040px]">
          <nav aria-label="Breadcrumb" className="text-[14px] text-ink-muted">
            <ol className="flex flex-wrap items-center gap-x-2">
              <li><a href="/" className="hover:text-ink">Home</a></li><li aria-hidden="true">/</li>
              <li><a href="/blog" className="hover:text-ink">Blog</a></li>
            </ol>
          </nav>
          <div className="mt-6 grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,68ch)_220px] lg:justify-center">
            <header className="min-w-0 lg:col-start-1 lg:row-start-1">
              <Tags tags={post.tags} />
              <h1 className="mt-4 text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em] sm:text-[48px]">{inlineText(post.title)}</h1>
              <p className="mt-5 text-[19px] leading-8 text-ink-muted sm:text-[21px]">{post.description}</p>
              <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-muted">
                <span>By {authorUrl ? <a href={authorUrl} className="font-semibold text-ink hover:underline" {...(isExternal(authorUrl) ? { target: "_blank", rel: "noopener" } : {})}>{post.author.name}</a> : <span className="font-semibold text-ink">{post.author.name}</span>}</span>
                <span aria-hidden="true">·</span><span>Published <time dateTime={post.date}>{fmtDate(post.date)}</time></span>
                {post.updated && post.updated !== post.date && <><span aria-hidden="true">·</span><span>Updated <time dateTime={post.updated}>{fmtDate(post.updated)}</time></span></>}
                <span aria-hidden="true">·</span><span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden="true" />{readingMinutes(post)} min read</span>
              </p>
              {post.cover?.src && <img src={post.cover.src} alt={post.cover.alt} width="1200" height="630" className="mt-8 aspect-[1200/630] h-auto w-full rounded-[20px] border border-border object-cover" />}
            </header>
            <nav aria-label="On this page" className="min-w-0 rounded-card border border-border bg-white p-5 lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start lg:border-0 lg:p-0">
              <p className="text-label font-bold uppercase tracking-[0.12em] text-ink-muted">In this article</p>
              <ol className="mt-3 space-y-2 text-[14px] leading-5 text-ink-muted">
                {heads.map((h) => <li key={h.id}><a href={`#${h.id}`} className="block hover:text-ink">{h.text}</a></li>)}
                {post.sources?.length > 0 && <li><a href="#sources" className="block hover:text-ink">Sources</a></li>}
              </ol>
            </nav>
            <div className="min-w-0 lg:col-start-1 lg:row-start-2">
              <Blocks post={post} />
              {post.sources?.length > 0 && (
                <section aria-labelledby="sources" className="mt-14 border-t border-border pt-8">
                  <h2 id="sources" className="scroll-mt-24 text-[22px] font-extrabold tracking-[-0.02em]">Sources</h2>
                  <ol className="mt-4 list-decimal space-y-2 pl-6 text-[15px] leading-6 text-ink-muted marker:font-semibold">
                    {post.sources.map((s, i) => <li key={i} id={`source-${i + 1}`} className="scroll-mt-24 pl-1"><a href={s.url} className="font-medium text-ink underline decoration-border underline-offset-2 hover:decoration-ink" {...(isExternal(s.url) ? { target: "_blank", rel: "noopener" } : {})}>{s.label}</a></li>)}
                  </ol>
                </section>
              )}
            </div>
          </div>
          <Cta />
          {related.length > 0 && (
            <section aria-labelledby="related" className="mt-16">
              <h2 id="related" className="text-[26px] font-extrabold tracking-[-0.03em]">Keep reading</h2>
              <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{related.map((p) => <PostCard key={p.slug} post={p} />)}</div>
            </section>
          )}
        </Container>
      </article>
    </Shell>
  );
}
