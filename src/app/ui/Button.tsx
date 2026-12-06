import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "./cn";
import { ExternalIcon } from "./icons";

/**
 * Pill buttons. A screen has one primary action at most; the rest are tonal or text buttons.
 * inverse is reserved for Quick exit, so the only dark button on any screen is the way out.
 */
export const buttonStyles = cva(
  // max-w-full: a long label wraps inside the pill on a narrow phone instead of widening the page.
  "inline-flex max-w-full shrink-0 items-center justify-center gap-2.5 rounded-pill text-center font-bold no-underline transition-colors duration-150 " +
    "disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-on hover:bg-primary-hover",
        tonal:
          "bg-primary-container text-primary-on-container hover:bg-primary-container-hover",
        text: "bg-transparent text-primary-strong hover:bg-surface-hover",
        danger: "bg-danger-strong text-white hover:bg-danger-on-container",
        inverse: "bg-inverse text-white hover:bg-inverse-hover",
      },
      size: {
        md: "min-h-12 px-5 text-label",
        lg: "min-h-14 px-9 text-body",
      },
    },
    compoundVariants: [{ variant: "text", size: "lg", className: "px-6" }],
    defaultVariants: { variant: "primary", size: "lg" },
  },
);

type StyleProps = VariantProps<typeof buttonStyles>;

export type ButtonProps = ComponentPropsWithRef<"button"> & StyleProps;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

export type ButtonLinkProps = LinkProps & StyleProps;

/**
 * A link to another screen of the app that looks like a button. Replaces the history entry by default, like every
 * in-app link (src/lib/history-replace.test.ts), so Back after Quick exit cannot reopen the petition.
 */
export function ButtonLink({ className, variant, size, ...props }: ButtonLinkProps) {
  return <Link replace className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

export type ExternalButtonProps = Omit<ComponentPropsWithRef<"a">, "target" | "rel"> &
  StyleProps & { href: string; children: ReactNode };

/** A link to another website. Opens in a new tab and says so, so the petition stays open here. */
export function ExternalButton({ className, variant, size, children, ...props }: ExternalButtonProps) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonStyles({ variant, size }), className)}
      {...props}
    >
      {children}
      <ExternalIcon size={18} />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
