import { cn } from "../lib/cn";

type SourceQuoteProps = {
  quote: string;
  className?: string;
};

/** Verbatim source text only. Browsers add quotation marks to <q>; blockquote does not. */
export function SourceQuote({ quote, className }: SourceQuoteProps) {
  return (
    <blockquote className={cn("border-l-2 border-ink/15 pl-3 not-italic", className)}>
      {quote}
    </blockquote>
  );
}
