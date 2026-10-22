import type { ReactNode } from "react";
import { cn } from "../lib/cn";

const control =
  "mt-2 w-full rounded-xl border border-ink/20 bg-white px-3 py-3 text-base text-ink shadow-sm";

export function TextField({
  id,
  label,
  hint,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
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
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer gap-3 rounded-xl border px-3 py-3",
        checked ? "border-pine bg-[#e7f2ec]" : "border-ink/15 bg-card",
      )}
    >
      <input
        type="checkbox"
        className="mt-1 size-5 shrink-0 accent-pine"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="block font-medium leading-snug">{label}</span>
        {hint ? <span className="mt-1 block text-sm text-[#3d3832]">{hint}</span> : null}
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
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer gap-3 rounded-xl border px-3 py-3",
        checked ? "border-pine bg-[#e7f2ec]" : "border-ink/15 bg-card",
      )}
    >
      <input
        type="radio"
        name={name}
        className="mt-1 size-5 shrink-0 accent-pine"
        checked={checked}
        onChange={onChange}
      />
      <span>
        <span className="block font-medium leading-snug">{label}</span>
        {hint ? <span className="mt-1 block text-sm text-[#3d3832]">{hint}</span> : null}
      </span>
    </label>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <aside className="rounded-xl border border-ink/10 bg-wheat/50 px-4 py-3 text-sm leading-relaxed text-[#3d3832]">
      {children}
    </aside>
  );
}
