import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "@looq-store/shared/styles.css";
import "./site.css";
import App from "./App";
import { startBeacon } from "./beacon";

const root = document.getElementById("root");
const app = <StrictMode><App url={window.location.pathname} /></StrictMode>;
// The build writes the page's HTML into #root. Hydrate it (no flash); render from scratch in dev, where #root is empty.
// Reduced-motion readers render fresh: motion starts some elements in their final state for them, which would not match the server's markup.
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (root.hasChildNodes() && !reduce) hydrateRoot(root, app);
else createRoot(root).render(app);
startBeacon();
