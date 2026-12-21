import { Link, useParams } from "react-router-dom";
import { EnvelopeSimple, MapPin, Phone, Clock } from "@phosphor-icons/react";
import { useStore } from "../store/StoreProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import Accordion from "../components/Accordion";
import NotFound from "./NotFound";

const P = ({ children }) => <p className="mt-3 text-body text-ink-muted first:mt-0">{children}</p>;
const H = ({ children }) => <h2 className="mb-1 mt-8 text-title text-ink">{children}</h2>;
const A = ({ to, children }) => <Link to={to} className="font-medium text-ink underline underline-offset-2">{children}</Link>;

function usePages() {
  const { config, source, money } = useStore();
  const name = config.storeName;
  const { contact } = config;
  const mail = contact.email ? <a className="font-medium text-ink underline underline-offset-2" href={`mailto:${contact.email}`}>{contact.email}</a> : "our support team";
  const free = source.freeShippingOver > 0;
  const cod = source.paymentMethods.includes("cod");

  return {
    privacy: {
      title: "Privacy policy",
      body: (
        <>
          <P>This page explains what {name} collects when you shop with us and how we use it. It is general information, not legal advice.</P>
          <H>What we collect</H>
          <P>When you place an order we collect your name, phone number, delivery address and, if you give it, your email address. Your cart is linked to your browser so it is still there when you return.</P>
          <H>How we use it</H>
          <P>We use your details to process and deliver your order, to tell you about its status, and to answer questions. If you subscribe to our newsletter we use your email to send you updates; you can unsubscribe at any time.</P>
          <H>Sharing</H>
          <P>We share details only with the people needed to fulfil your order, such as delivery partners and payment providers. We don't sell your personal information.</P>
          <H>Your choices</H>
          <P>You can ask us to correct or delete your information by contacting {mail}.</P>
        </>
      ),
    },
    terms: {
      title: "Terms of service",
      body: (
        <>
          <P>By using this website and placing orders with {name} you agree to these terms. They are general terms and not legal advice.</P>
          <H>Orders and prices</H>
          <P>Prices are shown in {source.currency} and may change without notice. An order is confirmed once you see the confirmation page. We may cancel an order if an item is out of stock or an error in price or description is found, and will refund any payment taken.</P>
          <H>Delivery and returns</H>
          <P>Delivery estimates are indicative. See our <A to="/p/shipping">shipping</A> and <A to="/p/returns">returns</A> pages for details.</P>
          <H>Use of the site</H>
          <P>Please don't misuse the site, attempt to disrupt it, or use it for anything unlawful. Product photos and content belong to {name} or its suppliers.</P>
          <H>Contact</H>
          <P>Questions about these terms? Reach us at {mail}.</P>
        </>
      ),
    },
    shipping: {
      title: "Shipping",
      body: (
        <>
          <H>Delivery options</H>
          <P><b className="text-ink">Standard delivery</b> costs {money(source.shippingFlat)}{free ? ` and is free on orders over ${money(source.freeShippingOver)}` : ""}. It usually takes 4–7 business days.</P>
          <P><b className="text-ink">Express delivery</b> is available at checkout for an additional charge and usually takes 1–3 business days.</P>
          <H>Payment on delivery</H>
          <P>{cod ? "Cash on delivery is available on eligible orders. Please keep the exact amount ready." : "Please pay online at checkout."}</P>
          <H>Tracking</H>
          <P>You can follow your order any time on the <A to="/track">order tracking</A> page with your order number and the email or phone you used at checkout.</P>
        </>
      ),
    },
    returns: {
      title: "Returns & refunds",
      body: (
        <>
          <P>We want you to love what you ordered. If something isn't right, here's how it works at {name}.</P>
          <H>Returns</H>
          <P>Unused items in their original condition and packaging can be returned within 7 days of delivery. Some items, such as innerwear, may not be eligible for hygiene reasons.</P>
          <H>How to start a return</H>
          <P>Contact {mail} with your order number and the item you'd like to return. We'll guide you through the next steps.</P>
          <H>Refunds</H>
          <P>Once a return is received and checked, refunds go to your original payment method (or by an agreed alternative for cash on delivery orders) within a few business days.</P>
        </>
      ),
    },
    faq: {
      title: "Frequently asked questions",
      body: (
        <div className="mt-2 border-t border-border">
          <Accordion title="How can I track my order?"><p>Open the <A to="/track">Track order</A> page and enter your order number with the email or phone you used at checkout.</p></Accordion>
          <Accordion title="What payment methods do you accept?"><p>{source.paymentMethods.map((m) => ({ cod: "Cash on delivery", mock: "Card payments", razorpay: "Online payments" }[m] || m)).join(", ") || "Payment options are shown at checkout."}.</p></Accordion>
          <Accordion title="How much is shipping?"><p>{free ? `Free on orders over ${money(source.freeShippingOver)}, otherwise ${money(source.shippingFlat)}.` : `A flat ${money(source.shippingFlat)}.`} Express delivery is available at checkout.</p></Accordion>
          <Accordion title="Can I return or exchange an item?"><p>Yes, within 7 days of delivery for unused items. See <A to="/p/returns">returns &amp; refunds</A>.</p></Accordion>
          <Accordion title="My item is out of stock. Will it come back?"><p>Stock changes live on the site. Check back soon or subscribe to our newsletter for restock news.</p></Accordion>
          <Accordion title="How do I contact you?"><p>Visit the <A to="/p/contact">contact page</A>.</p></Accordion>
        </div>
      ),
    },
    contact: {
      title: "Contact us",
      body: (
        <>
          <P>We're happy to help with orders, sizing, returns or anything else.</P>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {[
              contact.email && [EnvelopeSimple, "Email", <a key="e" href={`mailto:${contact.email}`} className="underline underline-offset-2">{contact.email}</a>],
              contact.phone && [Phone, "Phone", <a key="p" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="underline underline-offset-2">{contact.phone}</a>],
              contact.address && [MapPin, "Address", contact.address],
              contact.hours && [Clock, "Hours", contact.hours],
            ].filter(Boolean).map(([Icon, label, val]) => (
              <div key={label} className="flex items-start gap-3 rounded-card border border-border p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-tile" aria-hidden="true"><Icon size={20} /></span>
                <div className="min-w-0"><p className="text-caption text-ink-muted">{label}</p><p className="break-words text-body text-ink">{val}</p></div>
              </div>
            ))}
          </div>
          {!(contact.email || contact.phone || contact.address || contact.hours) && <P>Contact details haven't been added to this store yet. Please check back soon.</P>}
          <P>Looking for an order? <A to="/track">Track it here</A>.</P>
        </>
      ),
    },
  };
}

export default function StaticPage() {
  const { slug } = useParams();
  const pages = usePages();
  const page = Object.prototype.hasOwnProperty.call(pages, slug) ? pages[slug] : null;
  usePageTitle(page?.title);
  if (!page) return <NotFound />;
  return (
    <Container className="py-10 sm:py-14">
      <article className="mx-auto max-w-2xl">
        <h1 className="text-[30px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[38px] sm:leading-[46px]">{page.title}</h1>
        <div className="mt-4">{page.body}</div>
      </article>
    </Container>
  );
}
