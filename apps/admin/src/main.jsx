import React from "react";
import { createRoot } from "react-dom/client";
import "@looq-store/shared/styles.css";
import "./admin.css";   // must come after: it overrides --ls-primary for the admin only
import App from "./App";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
