import type { ReactNode } from "react";

// US phone numbers like 1-800-332-7385 or (317) 232-4747.
const PHONE = /(1-\d{3}-\d{3}-\d{4}|\(\d{3}\) \d{3}-\d{4})/g;

/** Plain text where each phone number is a tap-to-call link. */
export function PhoneText({ text }: { text: string }): ReactNode {
  const parts = text.split(PHONE);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        className="-my-2 inline-block py-2 font-semibold text-pine underline"
        href={`tel:${part.replace(/[^0-9+]/g, "")}`}
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}
