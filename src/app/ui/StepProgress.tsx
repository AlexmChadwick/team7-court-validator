import { cn } from "./cn";

/** "Step 2 of 3" with a bar for each step. The words carry the meaning; the bars are decoration. */
export function StepProgress({ current, total, label, className }: { current: number; total: number; label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={cn("h-1.5 w-10 rounded-pill sm:w-12", index < current ? "bg-primary" : "bg-line-soft")}
          />
        ))}
      </div>
      <p className="m-0 text-small text-surface-on-variant">{label ?? `Step ${current} of ${total}`}</p>
    </div>
  );
}
