import { Component } from "react";
import { motion, useReducedMotion } from "motion/react";
import { DEFAULT_HOME_SECTIONS } from "@looq-store/shared";
import { useStore } from "../store/StoreProvider";
import Container from "../components/Container";
import SectionHeading from "../components/SectionHeading";
import AdSlot from "../ads/AdSlot";
import Hero from "./Hero";
import Banner from "./Banner";
import CategoriesSection from "./CategoriesSection";
import ProductsSection from "./ProductsSection";
import Mosaic from "./Mosaic";
import Usp from "./Usp";
import TextSection from "./TextSection";

const PAD = { none: "", sm: "py-4 sm:py-6", md: "py-8 sm:py-12", lg: "py-12 sm:py-20" };
const DEFAULT_PAD = { hero: "none", banner: "sm", categories: "md", products: "md", mosaic: "md", usp: "sm", text: "md", ad: "none" };
const RADIUS = { none: "", tile: "rounded-tile", card: "rounded-card" };
/** Defence in depth: the server validates colours, we still only accept plain CSS colour syntax. */
const COLOUR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|hsla?\([\d\s.,%/a-z]+\)|var\(--[\w-]+\))$/i;
const safeColour = (v) => (typeof v === "string" && COLOUR.test(v.trim()) ? v.trim() : undefined);

const TITLED = new Set(["categories", "mosaic", "usp", "text"]);

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* a broken section must never take the homepage down */ }
  render() { return this.state.failed ? null : this.props.children; }
}

function Body({ section, index, radius, skipHeroPicks }) {
  const props = { section, index, radius, skipHeroPicks };
  switch (section.type) {
    case "hero": return <Hero {...props} />;
    case "banner": return <Banner {...props} />;
    case "categories": return <CategoriesSection {...props} />;
    case "products": return <ProductsSection {...props} />;
    case "mosaic": return <Mosaic {...props} />;
    case "usp": return <Usp {...props} />;
    case "text": return <TextSection {...props} />;
    // The ad carries its own spacing, so a slot with nothing to show leaves no empty band.
    case "ad": return section.props?.placement ? <AdSlot placement={section.props.placement} className="my-4 sm:my-6" /> : null;
    default: return null;
  }
}
const KNOWN = new Set(["hero", "banner", "categories", "products", "mosaic", "usp", "text", "ad"]);

function Section({ section, index, skipHeroPicks }) {
  const reduced = useReducedMotion();
  const st = section.style || {};
  const type = section.type;
  const bg = safeColour(st.bg);
  const fg = safeColour(st.fg);
  const pad = PAD[st.padY] !== undefined ? PAD[st.padY] : PAD[DEFAULT_PAD[type] || "md"];
  const full = (st.width || (type === "hero" ? "full" : "contained")) === "full";
  const radius = RADIUS[st.radius] ?? (type === "hero" ? "" : "rounded-card");
  const below = index > 1;
  const reveal = index > 0 && type !== "hero" && !reduced;
  const heading = TITLED.has(type) && section.title ? <SectionHeading title={section.title} subtitle={section.subtitle} inherit /> : null;
  const body = <Body section={section} index={index} radius={radius} skipHeroPicks={skipHeroPicks} />;
  let content;
  if (type === "hero") content = full ? body : <Container><div className={`overflow-hidden ${radius}`}>{body}</div></Container>;
  else content = <Container size={full ? "full" : "wide"}>{heading}{body}</Container>;
  return (
    <motion.section
      aria-label={section.title || undefined}
      // a section with nothing to show (no sponsored products, no ad) must not leave its padding behind as a blank band
      className={`${pad} ${below ? "ls-cv" : ""} [&:has(>div:empty)]:hidden [&:has([data-empty-section])]:hidden`}
      style={{ background: bg, color: fg }}
      {...(reveal ? { initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "0px 0px -60px 0px" }, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } : {})}
    >
      {content}
    </motion.section>
  );
}

/**
 * Renders config.home.sections (or the defaults) in order; disabled and unknown sections are skipped. The default "usp"
 * strip is left out: it promises fast delivery and 7-day returns, which a shop that configured nothing never agreed to.
 */
export default function HomeSections() {
  const { config } = useStore();
  const configured = Array.isArray(config.home?.sections) ? config.home.sections : [];
  const list = (configured.length ? configured : DEFAULT_HOME_SECTIONS.filter((s) => s.type !== "usp")).filter((s) => s && typeof s === "object" && s.enabled !== false && KNOWN.has(s.type));
  // On the untouched homepage a hero without a picture already shows the newest products, so the rail below carries on from there.
  const carryOn = !configured.length && !config.hero?.imageUrl;
  return list.map((s, i) => {
    const skip = carryOn && s.type === "products" && s.props?.source === "new";
    return (
      <Boundary key={s.id || `${s.type}-${i}`}>
        <Section section={skip ? { ...s, title: "More new arrivals" } : s} index={i} skipHeroPicks={skip} />
      </Boundary>
    );
  });
}
