// The list of blog posts. To publish a post: write src/blog/posts/<slug>.js (format: see README.md), import it here and add it to the array.
// Order doesn't matter: POSTS is sorted newest first below. Everything else (the /blog pages, sitemap.xml, llms.txt, llms-full.txt,
// the JSON-LD, rss.xml) reads from this list at build time, and the build fails with a clear message if a post is malformed.
//
// 
const posts = [
  // exampleSlug,
];

export const POSTS = posts.slice().sort((a, b) => (b.date + b.slug).localeCompare(a.date + a.slug));
