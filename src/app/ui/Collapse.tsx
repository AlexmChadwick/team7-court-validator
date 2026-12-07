import { useEffect, type ReactNode } from "react";
import { usePresence } from "./motion";

/**
 * A panel that grows open and shrinks closed under the button that controls it (styles in src/app/app.css).
 *
 * Closed, it is not on the page. While it closes it stays for a moment so it can shrink, but inert: Tab, clicks and
 * screen readers skip it, as if it were already gone.
 *
 * `appear` grows it open when it is first put on the page already open, and `onGone` says when it has finished
 * closing (both for src/app/ui/Presence.tsx).
 */
export function Collapse({
  open,
  id,
  className,
  appear,
  onGone,
  children,
}: {
  open: boolean;
  id?: string;
  className?: string;
  appear?: boolean;
  onGone?: () => void;
  children: ReactNode;
}) {
  const phase = usePresence(open, "--dur-medium", { appear });
  useEffect(() => {
    if (phase === "gone") onGone?.();
  }, [phase, onGone]);
  if (phase === "gone") return null;
  const closing = phase === "closing";
  return (
    <div id={id} data-phase={phase} inert={closing} aria-hidden={closing || undefined} className="v2-collapse">
      <div>
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}
