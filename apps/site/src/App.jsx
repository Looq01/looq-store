import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import Legal from "./Legal";
import Signup from "./Signup";
import Checkout from "./Checkout";
import Faq from "./Faq";
import Shell from "./Shell";
import { PAGE_COMPONENTS } from "./pages/index.js";
import OverlayHost from "./Overlays";
import AssistantLauncher from "./assistant/Launcher";
import { BlogIndex, BlogPost } from "./blog/BlogPages.jsx";
import { installHashLinks } from "./nav";
import { resolveRoute } from "./routes";
import { applyHead, routeHead } from "./seo";
import { Assistant, Branding, FinalCta, Footer, HowItWorks, Hero, Guides, OpenSource, Orders, Pricing, Problem, Tour, WorksWith } from "./sections";

function Home() {
  return (
    <Shell>
      <Hero />
      <WorksWith />
      <Problem />
      <HowItWorks />
      <Orders />
      <Assistant />
      <Branding />
      <Tour />
      <OpenSource />
      <Pricing details />
      <Faq />
      <Guides />
      <FinalCta />
    </Shell>
  );
}

function NotFound() {
  return (
    <Shell>
      <section className="px-5 pb-28 pt-[160px] text-center">
        <p className="text-label font-bold uppercase tracking-[0.14em] text-accent-strong">404</p>
        <h1 className="mt-3 text-[40px] font-extrabold tracking-[-0.04em]">We can't find that page.</h1>
        <p className="mt-3 text-[17px] text-ink-muted">The address may be old or mistyped.</p>
        <a href="/" className="mt-8 inline-flex h-12 items-center rounded-pill bg-accent px-6 text-[15px] font-semibold text-ink hover:bg-accent/80">Back to home</a>
      </section>
    </Shell>
  );
}

function Page({ route }) {
  switch (route.name) {
    case "signup": return <Signup />;
    case "checkout": return <Checkout />;
    case "legal": return <><Legal page={route.page} /><Footer /></>;
    case "blog": return <BlogIndex />;
    case "post": return <BlogPost post={route.post} />;
    case "page": { const Landing = PAGE_COMPONENTS[route.page.id]; return <Landing />; }
    case "notfound": return <NotFound />;
    default: return <Home />;
  }
}

/** `url` is the path to render (the build passes it; in the browser it is window.location.pathname). */
export default function App({ url }) {
  const route = resolveRoute(url);
  useEffect(() => { applyHead(routeHead(route)); return installHashLinks(); }, [route.path]); // eslint-disable-line react-hooks/exhaustive-deps
  return <MotionConfig reducedMotion="user"><Page route={route} /><OverlayHost /><AssistantLauncher hidden={route.name === "checkout"} /></MotionConfig>;
}
