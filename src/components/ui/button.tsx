import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded px-4 py-2.5 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 min-h-11",
  {
    variants: {
      variant: {
        primary: "bg-pine text-white hover:bg-navy",
        secondary: "bg-white text-navy border border-navy hover:bg-sand",
        quiet: "bg-transparent text-pine underline-offset-4 hover:underline px-2",
        exit: "bg-white text-navy border-2 border-navy hover:bg-sand",
      },
      size: {
        md: "px-4",
        lg: "px-5 py-3 text-lg",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonStyles> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}
