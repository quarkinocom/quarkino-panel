"use client";

import * as TogglePrimitive from "@radix-ui/react-toggle";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/cn";

const toggleVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-control text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  {
    variants: {
      variant: {
        default: "bg-transparent hover:bg-surface-raised data-[state=on]:bg-surface-raised",
        outline:
          "border border-border-strong bg-transparent hover:bg-surface-raised data-[state=on]:bg-surface-raised",
      },
      size: { sm: "h-9 px-2.5", md: "h-11 px-3.5" },
    },
    defaultVariants: { variant: "default", size: "md" },
  },
);

/**
 * A two-state button — `aria-pressed`, not a checkbox. Use it for a control
 * that turns something on in place; use Switch where the state is a setting.
 */
export const Toggle = React.forwardRef<
  React.ComponentRef<typeof TogglePrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>
>(function Toggle({ className, variant, size, ...props }, ref) {
  return (
    <TogglePrimitive.Root
      ref={ref}
      {...props}
      className={cn(toggleVariants({ variant, size }), className)}
    />
  );
});
