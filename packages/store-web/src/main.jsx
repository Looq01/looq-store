import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@looq-store/shared/styles.css";
import "./store.css";
import App from "./App";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
