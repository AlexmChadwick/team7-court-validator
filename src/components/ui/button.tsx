import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 min-h-11",
  {
    variants: {
      variant: {
        primary: "bg-pine text-white hover:bg-[#143328]",
        secondary: "bg-white text-ink border border-ink/20 hover:bg-sand",
        quiet: "bg-transparent text-pine underline-offset-4 hover:underline px-2",
        exit: "bg-[#111111] text-[#ffe566] hover:bg-black border border-[#ffe566]",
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
