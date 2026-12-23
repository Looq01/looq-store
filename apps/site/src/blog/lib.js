import { POSTS } from "./index.js";
export * from "./text.js";
export { POSTS };

export const getPost = (slug) => POSTS.find((p) => p.slug === slug);

/** Up to `n` other posts: the ones sharing the most tags first, then the newest. */
export function relatedPosts(post, n = 3) {
  const tags = new Set(post.tags || []);
  return POSTS.filter((p) => p.slug !== post.slug)
    .map((p) => ({ p, score: (p.tags || []).filter((t) => tags.has(t)).length }))
    .sort((a, b) => b.score - a.score || (b.p.date + b.p.slug).localeCompare(a.p.date + a.p.slug))
    .slice(0, n)
    .map((x) => x.p);
}
