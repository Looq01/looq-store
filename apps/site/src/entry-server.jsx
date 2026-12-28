// Server entry for the build-time prerender (scripts/prerender.mjs). Not used in the browser.
import { renderToString } from "react-dom/server";
import App from "./App";

export const render = (url) => renderToString(<App url={url} />);
export { allRoutes, resolveRoute } from "./routes";
export { headHtml, routeHead } from "./seo";
export { buildLlms, buildLlmsFull, buildRobots, buildRss, buildSitemap } from "./crawl";
export { POSTS } from "./blog/lib.js";
export { validatePost } from "./blog/text.js";
