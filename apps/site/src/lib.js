import { useEffect, useState } from "react";

const u = (id, w = 500) => `https://images.unsplash.com/${id}?w=${w}&q=70&auto=format&fit=crop`;

/** Sample product photos used by the animations (a fictional linen label, "Mira Studio"). */
export const IMG = {
  tee: u("photo-1521572163474-6864f9cf17ab"),
  jacket: u("photo-1551028719-00167b16eac5"),
  jeans: u("photo-1542272604-787c3835535d"),
  sneakers: u("photo-1549298916-b41d501d3772"),
  dress: u("photo-1572804013309-59a88b7e92f1"),
  coat: u("photo-1539533018447-63fcce2678e3"),
  shirt: u("photo-1596755094514-f87e34085b2c"),
  hero: u("photo-1490481651871-ab68de25d43d", 700),
};

/** Matches a media query and keeps in sync. */
export function useMedia(query, initial = false) {
  // Starts at `initial` on the server and on the first client render (so hydration matches), then follows the real query.
  const [match, setMatch] = useState(initial);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}

/** The open-source repositories. */
export const GITHUB_URL = "https://github.com/Mayank06711/looq-store";
export const GITHUB_SERVER_URL = "https://github.com/Mayank06711/looq-store-server";

/** Where the "Get started" buttons go: the sign-up page on this site. */
export const SIGNUP_URL = "/signup";

/** The looq store platform API (self-serve sign-up and the sub-domain check). */
export const API_URL = (import.meta.env.VITE_API_URL || "https://api.looqstore.com").replace(/\/$/, "");

export const SUPPORT_EMAIL = "support@looqstore.com";
