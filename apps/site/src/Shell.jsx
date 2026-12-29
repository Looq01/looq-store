import Header from "./Header";
import { Footer } from "./sections";

/** Page frame: skip link, the floating header, <main>, footer. */
export default function Shell({ children, className = "" }) {
  return (
    <div className={`page-wash min-h-screen bg-bg font-inter text-ink ${className}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-pill focus:bg-ink focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
    </div>
  );
}
