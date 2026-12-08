import { createContext, isValidElement, useContext, useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { cn } from "./cn";
import { PresenceList, type PresenceItem } from "./Presence";

/**
 * Every answer on the form is one of these: a label, optional help, the control, and a slot for its check.
 * The check slot is a polite live region, so a check that appears while someone types is read out once,
 * without moving focus. A check grows in and shrinks away (src/app/ui/Presence.tsx); give it a key when another
 * kind of check can take its place, so one shrinks away while the other grows in.
 */

export const QuestionNavigation = createContext<ReactNode>(null);

export type FieldTone = "problem" | "attention" | "ok";

interface FieldParts {
  label: ReactNode;
  /** Shown between the label and the control. */
  help?: ReactNode;
  /** A CheckCard, CheckNote or CheckOk. */
  check?: ReactNode;
  /** Colors the control's border to match the check. Only "problem" marks the answer invalid. */
  tone?: FieldTone;
  /** The label is the screen's question: it becomes the page's h1. */
  question?: boolean;
  className?: string;
}

/** The check in a field's check slot, as a PresenceList, with the room above it inside it so that room moves too. */
function checkItems(check: ReactNode): PresenceItem[] {
  if (!check) return [];
  return [{ key: isValidElement(check) && check.key != null ? String(check.key) : "check", node: check }];
}

/** The border changes color with the check under it. */
const CONTROL = "w-full rounded-field border-2 bg-surface-bright transition-[border-color] duration-medium ease-standard text-surface-on placeholder:text-surface-on-variant";
const TONE: Record<FieldTone | "none", string> = {
  none: "border-line",
  problem: "border-danger",
  attention: "border-primary-strong",
  ok: "border-primary",
};

function useFieldIds(id: string | undefined, help: boolean, check: boolean) {
  const auto = useId();
  const control = id ?? `field${auto}`;
  const helpId = `${control}-help`;
  const checkId = `${control}-check`;
  const describedBy = [help ? helpId : null, check ? checkId : null].filter(Boolean).join(" ") || undefined;
  return { control, helpId, checkId, describedBy };
}

function FieldFrame({
  parts,
  ids,
  children,
}: {
  parts: FieldParts;
  ids: ReturnType<typeof useFieldIds>;
  children: ReactNode;
}) {
  const { label, help, check, question, className } = parts;
  const navigation = useContext(QuestionNavigation);
  const labelEl = (
    <label
      htmlFor={ids.control}
      className={question ? "block text-headline" : "text-body font-bold"}
    >
      {label}
    </label>
  );
  return (
    <div className={cn("flex flex-col", question ? "gap-0" : "gap-2.5", className)}>
      {question ? (
        <div className="flex min-w-0 flex-col items-start gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <h1 className="m-0 min-w-0 text-headline">{labelEl}</h1>
          {navigation ? <div className="max-w-full lg:shrink-0">{navigation}</div> : null}
        </div>
      ) : labelEl}
      {help ? (
        <div
          id={ids.helpId}
          className={question ? "mt-[var(--space-xs)] max-w-measure text-body-lg text-surface-on-variant" : "-mt-1 text-small text-surface-on-variant"}
        >
          {help}
        </div>
      ) : null}
      <div className={question ? "mt-[var(--space-s)]" : undefined}>{children}</div>
      <div id={ids.checkId} aria-live="polite">
        <PresenceList items={checkItems(check)} itemClassName={question ? "pt-3" : "pt-1"} />
      </div>
    </div>
  );
}

export type TextFieldProps = FieldParts & Omit<ComponentPropsWithRef<"input">, keyof FieldParts | "aria-describedby"> & {
  /** Width of the box: full by default; "short" for numbers and dates. */
  width?: "full" | "short" | "medium";
};

export function TextField({ label, help, check, tone, question, className, width = "full", id, type = "text", ...input }: TextFieldProps) {
  const ids = useFieldIds(id, Boolean(help), Boolean(check));
  return (
    <FieldFrame parts={{ label, help, check, question, className }} ids={ids}>
      <input
        id={ids.control}
        type={type}
        aria-describedby={ids.describedBy}
        aria-invalid={tone === "problem" || undefined}
        className={cn(
          CONTROL,
          TONE[tone ?? "none"],
          "h-[clamp(3rem,7vh,4rem)] px-5 text-[1.3125rem]",
          width === "short" && "max-w-40",
          width === "medium" && "max-w-sm",
        )}
        {...input}
      />
    </FieldFrame>
  );
}

export type TextAreaProps = FieldParts & Omit<ComponentPropsWithRef<"textarea">, keyof FieldParts | "aria-describedby">;

export function TextArea({ label, help, check, tone, question, className, id, rows = 4, ...textarea }: TextAreaProps) {
  const ids = useFieldIds(id, Boolean(help), Boolean(check));
  return (
    <FieldFrame parts={{ label, help, check, question, className }} ids={ids}>
      <textarea
        id={ids.control}
        rows={rows}
        aria-describedby={ids.describedBy}
        aria-invalid={tone === "problem" || undefined}
        className={cn(CONTROL, TONE[tone ?? "none"], "block min-h-[clamp(6rem,18vh,150px)] resize-y px-[1.375rem] py-[clamp(0.625rem,1.8vh,1.25rem)] text-body-lg leading-relaxed")}
        {...textarea}
      />
    </FieldFrame>
  );
}

export type SelectFieldProps = FieldParts &
  Omit<ComponentPropsWithRef<"select">, keyof FieldParts | "aria-describedby"> & {
    options: readonly string[];
    /** Shown as the empty first choice. */
    placeholder: string;
  };

export function SelectField({ label, help, check, tone, question, className, id, options, placeholder, ...select }: SelectFieldProps) {
  const ids = useFieldIds(id, Boolean(help), Boolean(check));
  return (
    <FieldFrame parts={{ label, help, check, question, className }} ids={ids}>
      <select
        id={ids.control}
        aria-describedby={ids.describedBy}
        aria-invalid={tone === "problem" || undefined}
        className={cn(CONTROL, TONE[tone ?? "none"], "h-[clamp(3rem,7vh,4rem)] max-w-md px-5 text-[1.3125rem]")}
        {...select}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </FieldFrame>
  );
}

/**
 * A set of check or radio tiles that answer one question. With `question`, the legend is the screen's question and
 * the page's h1. Its check sits under the choices, like a field's.
 */
export function ChoiceGroup({
  legend,
  help,
  check,
  question,
  columns = 1,
  className,
  children,
}: Omit<FieldParts, "label" | "tone"> & {
  legend: ReactNode;
  /** "row": short answers such as Yes, No and Not sure side by side. */
  columns?: 1 | 2 | "row";
  children: ReactNode;
}) {
  const navigation = useContext(QuestionNavigation);
  const ids = useFieldIds(undefined, Boolean(help), Boolean(check));
  const showNavigation = question && navigation;
  return (
    <fieldset
      aria-describedby={ids.describedBy}
      className={cn(
        "m-0 flex min-w-0 flex-col border-0 p-0",
        showNavigation && "lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-4",
        className,
      )}
    >
      {question ? (
        <legend className="contents">
          <h1 className="m-0 text-headline">{legend}</h1>
        </legend>
      ) : (
        <legend className="mb-2.5 p-0 text-body font-bold">{legend}</legend>
      )}
      {showNavigation ? <div className="mt-2 min-w-0 lg:mt-0">{navigation}</div> : null}
      {help ? (
        <div id={ids.helpId} className={question ? "mt-[var(--space-xs)] max-w-measure text-body-lg text-surface-on-variant lg:col-span-2" : "-mt-1 mb-2.5 text-small text-surface-on-variant"}>
          {help}
        </div>
      ) : null}
      <div
        className={cn(
          question ? "mt-[var(--space-s)] lg:col-span-2" : undefined,
          columns === 2 ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : columns === "row" ? "flex flex-wrap gap-3 [&>*]:min-w-[9rem]" : "flex flex-col gap-2.5",
        )}
      >
        {children}
      </div>
      <div id={ids.checkId} aria-live="polite" className={question ? "lg:col-span-2" : undefined}>
        <PresenceList items={checkItems(check)} itemClassName="pt-3" />
      </div>
    </fieldset>
  );
}
