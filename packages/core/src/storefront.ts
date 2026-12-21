import type { StorefrontConfig } from "./types";

export const DEFAULT_STOREFRONT: StorefrontConfig = {
  storeName: "Looq Store",
  tagline: "Everyday fashion, made simple.",
  logoUrl: "",
  accent: "#d6001c",
  hero: {
    eyebrow: "New season",
    title: "Wear what feels like you",
    subtitle: "Fresh arrivals across tops, denim, footwear and more.",
    cta: "Shop now",
    imageUrl: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1400&q=70",
  },
  announcement: "Free shipping on orders over ₹1,999",
  layout: { density: "comfortable" },
  footer: {
    columns: [],
    legalLinks: [
      { label: "Privacy policy", href: "/p/privacy" },
      { label: "Terms of service", href: "/p/terms" },
    ],
    newsletter: true,
    copyright: "",
  },
  contact: { email: "", phone: "", address: "", hours: "" },
  social: { instagram: "", facebook: "", x: "", youtube: "", pinterest: "" },
  onboarded: false,
};
