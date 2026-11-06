import { useId, type ReactNode } from "react";
import { cn } from "../lib/cn";

const control =
  "mt-2 min-h-11 w-full rounded border border-ink/40 bg-white px-3 py-2 text-base text-ink";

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
        className={control}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-describedby={hint ? `${id}-hint` : undefined}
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
        className={cn(control, "leading-relaxed")}
        value={value}
        aria-describedby={hint ? `${id}-hint` : undefined}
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
