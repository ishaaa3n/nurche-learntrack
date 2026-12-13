import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactNode } from "react";

export function cn(...values: ClassValue[]) {
  return twMerge(clsx(values));
}

const buttonStyles = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60",
  {
    variants: {
      variant: {
        primary: "bg-forest text-white hover:bg-[#153a24]",
        outline: "border border-[#e6e1d8] bg-white text-ink hover:bg-ivory",
        ghost: "text-ink hover:bg-sage",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles>;

export function Button({ className, variant, ...props }: ButtonProps) {
  return <button className={cn(buttonStyles({ variant }), className)} {...props} />;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-12 w-full rounded-xl border border-[#e6dfcc] bg-ivory px-4 text-sm text-ink outline-none transition focus:border-forest focus:ring-2 focus:ring-sage placeholder:text-[#626b5d]",
        className,
      )}
      {...props}
    />
  );
});

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-2 block text-sm font-medium text-ink", className)} {...props} />;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
    return <section className={cn("rounded-2xl border border-[#e6e1d8] bg-white", className)}>{children}</section>;
}

export function PageLoading() {
  return (
    <div className="grid min-h-screen place-items-center bg-ivory" role="status" aria-label="Loading Nurche">
      <div className="size-9 animate-spin rounded-full border-[3px] border-sage border-t-forest" />
    </div>
  );
}
