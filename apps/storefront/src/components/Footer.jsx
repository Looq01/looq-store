import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretDown, CheckCircle, EnvelopeSimple, FacebookLogo, InstagramLogo, MapPin, PaperPlaneTilt, Phone, PinterestLogo, Clock, XLogo, YoutubeLogo } from "@phosphor-icons/react";
import { Button, Input, toast } from "@looq-store/shared/ui";
import { useCategories, useStore } from "../store/StoreProvider";
import { api } from "../lib/api";
import { categoryHref } from "../lib/filters";
import { useAds } from "../ads/AdsProvider";
import { openAssistant } from "../assistant/store";
import { isEmail, isInternal, safeHref, socialHref } from "../lib/format";
import Container from "./Container";
import Logo from "./Logo";
import PoweredBy from "./PoweredBy";
import ClampText from "./ClampText";

const SOCIALS = [
  { key: "instagram", label: "Instagram", Icon: InstagramLogo },
  { key: "facebook", label: "Facebook", Icon: FacebookLogo },
  { key: "x", label: "X", Icon: XLogo },
  { key: "youtube", label: "YouTube", Icon: YoutubeLogo },
  { key: "pinterest", label: "Pinterest", Icon: PinterestLogo },
];

/** Always-present links to the owner pages (/p/:key); the config legalLinks add to these, never replace them. */
const LEGAL = [{ label: "Terms", href: "/p/terms" }, { label: "Privacy", href: "/p/privacy" }];

const LG_GRID = { 2: "lg:grid-cols-[1.6fr_1fr_1fr]", 3: "lg:grid-cols-[1.5fr_repeat(3,1fr)]", 4: "lg:grid-cols-[1.4fr_repeat(4,1fr)]" };
const MD_GRID = { 2: "md:grid-cols-2", 3: "md:grid-cols-3" };

const linkCls = "inline-block max-lg:flex max-lg:min-h-11 max-lg:min-w-11 max-lg:items-center rounded-[4px] py-1 text-body text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink";

function FooterLink({ href, children }) {
  const h = safeHref(href);
  if (!h) return null;
  return isInternal(h) ? (
    <Link to={h} className={linkCls}>{children}</Link>
  ) : (
    <a href={h} className={linkCls} {...(/^https?:/i.test(h) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{children}</a>
  );
}

/** Column that is an accordion on mobile and always open from md up. */
function Column({ title, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border md:border-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between py-4 text-left text-[12px] font-semibold uppercase tracking-[0.1em] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink md:pointer-events-none md:cursor-default md:py-0 md:pb-3"
      >
        {title}
        <CaretDown size={14} weight="bold" aria-hidden="true" className={`transition-transform md:hidden ${open ? "rotate-180" : ""}`} />
      </button>
      <ul className={`${open ? "block" : "hidden"} pb-4 md:block md:pb-0`}>{children}</ul>
    </div>
  );
}

function Newsletter() {
  const reduced = useReducedMotion();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [state, setState] = useState("idle"); // idle | busy | done
  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email)) { setError("Enter a valid email address"); return; }
    setError("");
    setState("busy");
    try {
      await api.newsletter(email.trim());
      setState("done");
    } catch (err) {
      setState("idle");
      toast.error(err.message || "Couldn't subscribe. Please try again.");
    }
  };
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink">Stay in the loop</p>
      <p className="mt-2 text-body text-ink-muted">New arrivals and offers, straight to your inbox. No spam.</p>
      <AnimatePresence mode="wait" initial={false}>
        {state === "done" ? (
          <motion.p key="ok" role="status" initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex items-center gap-2 text-body font-medium text-success">
            <CheckCircle size={22} weight="fill" aria-hidden="true" /> You're subscribed. Thank you!
          </motion.p>
        ) : (
          <motion.form key="form" onSubmit={submit} noValidate exit={{ opacity: 0 }} className="mt-4 flex items-start gap-2">
            <Input aria-label="Email address" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }} error={error} />
            <Button type="submit" size="lg" loading={state === "busy"} icon={PaperPlaneTilt} className="shrink-0" aria-label="Subscribe">
              <span className="hidden sm:inline">Subscribe</span>
            </Button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

const Pay = ({ children, title }) => (
  <span title={title} className="grid h-7 min-w-[2.75rem] place-items-center rounded-[6px] border border-border bg-surface px-2 text-xs font-extrabold tracking-wide text-ink-muted">{children}</span>
);
const MastercardMark = () => (
  <svg width="26" height="16" viewBox="0 0 26 16" role="img" aria-label="Mastercard"><circle cx="9" cy="8" r="7" fill="#eb001b" fillOpacity=".85" /><circle cx="17" cy="8" r="7" fill="#f79e1b" fillOpacity=".85" /></svg>
);

export default function Footer() {
  const { config, source, tenant } = useStore();
  const { categories } = useCategories();
  const { canSettings, openSettings } = useAds();
  const year = new Date().getFullYear();
  const { contact, footer } = config;
  const socials = SOCIALS.map((s) => ({ ...s, href: socialHref(s.key, config.social?.[s.key]) })).filter((s) => s.href);
  const hasContact = contact.email || contact.phone || contact.address || contact.hours;
  const methods = source.paymentMethods || [];
  const customCols = (footer.columns || []).filter((c) => c?.title && c.links?.some((l) => safeHref(l.href)));
  const cols = 2 + customCols.length;
  const legal = [...LEGAL, ...(footer.legalLinks || []).filter((l) => l?.label && safeHref(l.href) && !LEGAL.some((x) => x.href === l.href))];

  return (
    <footer className="mt-20 print:hidden border-t border-border bg-tile/60 font-inter" aria-label="Site footer">
      <Container className="py-12 max-md:pb-20 lg:py-16">
        <div className={`grid gap-10 lg:gap-12 ${LG_GRID[Math.min(cols, 4)]}`}>
          <div className="max-w-sm lg:pr-4">
            <Logo height="h-9" />
            {config.tagline && <p className="mt-3 text-body text-ink-muted">{config.tagline}</p>}
            {socials.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2">
                {socials.map(({ key, label, Icon, href }) => (
                  <li key={key}>
                    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="grid h-10 w-10 place-items-center rounded-pill border border-border bg-surface text-ink transition-colors hover:bg-ink hover:text-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
                      <Icon size={20} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {footer.newsletter && <div className="mt-8 hidden lg:block"><Newsletter /></div>}
          </div>

          <div className={`grid gap-x-8 ${MD_GRID[Math.min(cols, 3)]} lg:contents`}>
            <Column title="Shop">
              <li><FooterLink href="/shop">All products</FooterLink></li>
              {categories.slice(0, 8).map((c) => <li key={c.handle}><FooterLink href={categoryHref(c.handle)}>{c.name}</FooterLink></li>)}
              <li><FooterLink href="/categories">All categories</FooterLink></li>
            </Column>
            <Column title="Help">
              <li><FooterLink href="/p/shipping">Shipping</FooterLink></li>
              <li><FooterLink href="/p/returns">Returns &amp; refunds</FooterLink></li>
              <li><FooterLink href="/track">Track order</FooterLink></li>
              <li><FooterLink href="/p/faq">FAQ</FooterLink></li>
              <li><FooterLink href="/p/about">About us</FooterLink></li>
              <li><FooterLink href="/p/contact">Contact us</FooterLink></li>
              {tenant?.features?.ai !== false && <li><button type="button" onClick={() => openAssistant()} className={linkCls}>Ask AI</button></li>}
            </Column>
            {customCols.map((c, i) => (
              <Column key={`${c.title}-${i}`} title={c.title}>
                {c.links.map((l, j) => <li key={`${l.href}-${j}`}><FooterLink href={l.href}>{l.label}</FooterLink></li>)}
              </Column>
            ))}
          </div>

          {footer.newsletter && <div className="lg:hidden"><Newsletter /></div>}
        </div>

        {hasContact && (
          <address className="mt-10 grid gap-4 rounded-card border border-border bg-surface p-5 not-italic sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
            {contact.email && <ContactItem Icon={EnvelopeSimple} label="Email" href={`mailto:${contact.email}`}>{contact.email}</ContactItem>}
            {contact.phone && <ContactItem Icon={Phone} label="Phone" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</ContactItem>}
            {contact.address && <ContactItem Icon={MapPin} label="Address" clamp>{contact.address}</ContactItem>}
            {contact.hours && <ContactItem Icon={Clock} label="Hours" clamp>{contact.hours}</ContactItem>}
          </address>
        )}

        <div className="mt-10 flex flex-col gap-5 border-t border-border pt-6 text-caption text-ink-muted md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1.5">
            <p>{footer.copyright || `© ${year} ${config.storeName}. All rights reserved.`}</p>
            {/* Where the products come from is for the owner, not shoppers: shown only while developing. */}
            {import.meta.env.DEV && source.label && (
              <p className="inline-flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${source.catalogLive ? "bg-success" : "bg-warning"}`} aria-hidden="true" />
                Catalogue: {source.label}
              </p>
            )}
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1" aria-label="Legal">
            {legal.map((l, i) => <li key={`${l.href}-${i}`}><FooterLink href={l.href}>{l.label}</FooterLink></li>)}
            {canSettings && <li><button type="button" onClick={openSettings} className={linkCls}>Cookie settings</button></li>}
          </ul>
          <ul className="flex flex-wrap items-center gap-1.5" aria-label="Accepted payment methods">
            {methods.includes("cod") && <li><Pay title="Cash on delivery">COD</Pay></li>}
            {(methods.includes("mock") || methods.includes("razorpay")) && (
              <>
                <li><Pay title="Visa"><span className="text-xs italic text-[#1a1f71]">VISA</span></Pay></li>
                <li><Pay title="Mastercard"><MastercardMark /></Pay></li>
              </>
            )}
            {methods.includes("razorpay") && source.currency === "INR" && <li><Pay title="UPI">UPI</Pay></li>}
          </ul>
        </div>
        <div className="mt-5 flex justify-center md:justify-end"><PoweredBy /></div>
      </Container>
    </footer>
  );
}

function ContactItem({ Icon, label, href, clamp = false, children }) {
  const body = href ? <a href={href} className="break-words underline-offset-2 hover:underline">{children}</a> : clamp ? <ClampText lines={3}>{children}</ClampText> : <span className="break-words">{children}</span>;
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-tile bg-tile text-ink" aria-hidden="true"><Icon size={18} /></span>
      <div className="min-w-0">
        <p className="text-caption text-ink-muted">{label}</p>
        <div className="text-body text-ink">{body}</div>
      </div>
    </div>
  );
}
