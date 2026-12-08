import { Suspense, type ReactNode } from "react";

/**
 * A page from before the redesign, shown inside the new frame: printable results, the resource map, and the
 * testers' page. Its own content keeps its older styles until it is redesigned.
 */
export function LegacyPage({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[88rem] px-4 pb-16 pt-6 sm:px-10 sm:pt-10">
      <Suspense fallback={<p role="status">Loading…</p>}>{children}</Suspense>
    </div>
  );
}
