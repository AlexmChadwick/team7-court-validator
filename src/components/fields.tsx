import { createContext, useContext, useId, type ReactNode } from "react";
import { cn } from "../lib/cn";

const control =
  "mt-2 min-h-11 w-full rounded border border-ink/40 bg-white px-3 py-2 text-base text-ink";

/** Finding ids by the id of the question they are about. A question listed here is marked invalid and points at its finding. */
const FieldFindingsContext = createContext<ReadonlyMap<string, readonly string[]>>(new Map());
export const FieldFindingsProvider = FieldFindingsContext.Provider;

/** The aria attributes that tie a question to the findings shown on its step. */
export function useFieldFindings(id: string, hint: boolean): { invalid: "true" | undefined; describedBy: string | undefined } {
  const findings = useContext(FieldFindingsContext).get(id) ?? [];
  const ids = [hint ? `${id}-hint` : null, ...findings.map((flagId) => `flag-${flagId}`)].filter(Boolean).join(" ");
  return { invalid: findings.length > 0 ? "true" : undefined, describedBy: ids || undefined };
}

export function TextField({
  id,
  label,
  hint,
  value,
  onChange,
  placeholder,
  inputMode,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Shows the number keyboard on phones when set to "numeric". */
  inputMode?: "numeric" | "decimal" | "text" | "tel" | "url" | "email";
}) {
  const tie = useFieldFindings(id, Boolean(hint));
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-[#3d3832]">
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        name={id}
        autoComplete="off"
        className={cn(control, tie.invalid && "border-clay")}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={tie.invalid}
        aria-describedby={tie.describedBy}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function AreaField({
  id,
  label,
  hint,
  value,
  onChange,
  rows = 5,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  const tie = useFieldFindings(id, Boolean(hint));
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-[#3d3832]">
          {hint}
        </p>
      ) : null}
      <textarea
        id={id}
        name={id}
        autoComplete="off"
        rows={rows}
        className={cn(control, "leading-relaxed", tie.invalid && "border-clay")}
        value={value}
        aria-invalid={tie.invalid}
        aria-describedby={tie.describedBy}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function CheckChoice({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hint?: string;
}) {
  const hintId = useId();
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer gap-3 border px-3 py-3",
        checked ? "border-pine border-l-4 bg-white" : "border-ink/20 bg-white",
      )}
    >
      <input
        type="checkbox"
        className="mt-1 size-5 shrink-0 accent-pine"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={hint ? hintId : undefined}
      />
      <span>
        <span className="block font-medium leading-snug">{label}</span>
        {hint ? <span id={hintId} className="mt-1 block text-sm text-[#3d3832]">{hint}</span> : null}
      </span>
    </label>
  );
}

export function RadioChoice({
  name,
  checked,
  onChange,
  label,
  hint,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  hint?: string;
}) {
  const hintId = useId();
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer gap-3 border px-3 py-3",
        checked ? "border-pine border-l-4 bg-white" : "border-ink/20 bg-white",
      )}
    >
      <input
        type="radio"
        name={name}
        className="mt-1 size-5 shrink-0 accent-pine"
        checked={checked}
        onChange={onChange}
        aria-describedby={hint ? hintId : undefined}
      />
      <span>
        <span className="block font-medium leading-snug">{label}</span>
        {hint ? <span id={hintId} className="mt-1 block text-sm text-[#3d3832]">{hint}</span> : null}
      </span>
    </label>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <aside className="border-l-4 border-pine bg-white px-4 py-3 text-sm leading-relaxed text-[#3d4551]">
      {children}
    </aside>
  );
}
