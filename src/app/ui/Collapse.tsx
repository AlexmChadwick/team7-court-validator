import type { ReactNode } from "react";
import { usePresence } from "./motion";

/**
 * A panel that grows open and shrinks closed under the button that controls it (styles in src/app/app.css).
 *
 * Closed, it is not on the page. While it closes it stays for a moment so it can shrink, but inert: Tab, clicks and
 * screen readers skip it, as if it were already gone.
 */
export function Collapse({ open, id, className, children }: { open: boolean; id?: string; className?: string; children: ReactNode }) {
  const phase = usePresence(open);
  if (phase === "gone") return null;
  return (
    <div id={id} data-phase={phase} inert={phase === "closing"} className="v2-collapse">
      <div>
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}
