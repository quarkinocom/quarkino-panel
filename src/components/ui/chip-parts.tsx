import * as React from "react";

import { cn } from "@/lib/cn";

/**
 * A chosen value drawn inside a field, and the button that lets it go.
 *
 * Shared because two fields draw one: `Combobox` for a choice out of a
 * known list and `TagsInput` for a word somebody typed. A chip that looked one
 * way in one and another way in the other would be two answers to one
 * question, which is `menu-parts`' reason, one component over.
 */
export const CHIP =
  "bg-surface-raised text-theme-xs text-foreground rounded-control flex items-center gap-1 py-0.5 ps-2 pe-1 font-medium";

export interface ChipRemoveProps extends Omit<
  React.ComponentPropsWithoutRef<"button">,
  "aria-label" | "children" | "type"
> {
  /** Required: three chips whose buttons all say "Remove" name none of them. */
  label: string;
}

/**
 * The cross. 24px at a mouse and a finger's reach at a touch, and
 * `-my-1` so the chip does not grow to hold a box whose extra height draws
 * nothing.
 *
 * Absent rather than disabled on a read-only field — that is the caller's to
 * decide, by not drawing it; `schema-forms`: a greyed-out cross is still an
 * offer, and one already refused.
 */
export function ChipRemove({ label, className, ...props }: ChipRemoveProps) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className={cn(
        "text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control tap-area -my-1 flex size-(--target-min) shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-1",
        className,
      )}
    >
      <svg aria-hidden="true" className="h-3 w-3" viewBox="0 0 12 12" fill="none">
        <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  );
}
