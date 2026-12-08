import { useState } from "react";

/** Copies text to the clipboard and says so in a visible status. The status is also announced. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void copy()}
        className="min-h-11 rounded-lg border-2 border-navy px-4 text-sm font-semibold text-navy hover:bg-[#e8eef5]"
      >
        {label}
      </button>
      <span role="status" className="text-sm font-semibold text-pine">
        {copied ? "Copied" : ""}
      </span>
    </span>
  );
}
