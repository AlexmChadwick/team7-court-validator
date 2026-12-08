// Must stay the first import: polyfills for older Safari (see src/lib/compat.ts).
import "./lib/compat";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";
// After index.css: the redesign's base rules must follow Tailwind's reset, and stay below its utilities in weight.
import "@fontsource-variable/atkinson-hyperlegible-next";
import "./app/app.css";
import { markEntry } from "./lib/step-history";

// Before the router reads history: the extra entry Quick exit leaves from (src/lib/step-history.ts).
markEntry();

const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing root element");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
