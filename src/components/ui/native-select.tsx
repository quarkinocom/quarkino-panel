"use client";

import * as React from "react";

import {
  FIELD_BOX,
  FIELD_EDGE_INVALID,
  FIELD_EDGE_REST,
  useFormField,
} from "@/components/ui/form-field";
import { cn } from "@/lib/cn";

export interface NativeSelectProps extends React.ComponentPropsWithoutRef<"select"> {
  invalid?: boolean;
}

/**
 * The native `<select>`, kept deliberately.
 *
 * The decision AC 11 asked for: **keep it as the default for a plain list of
 * options.** It brings correct semantics, keyboard behaviour and typeahead for
 * free, and on a phone it opens the platform picker, which no recreation
 * matches.
 *
 * Its one real cost is that the option list is drawn by the operating system,
 * so the design system cannot reach it and it does not follow the theme. That
 * is a genuine gap for a themeable base — but it is a gap in one popup, against
 * a recreation that has to earn back semantics, typeahead and mobile behaviour.
 *
 * So: this is the default. `Combobox` exists for the cases the native
 * control genuinely cannot serve — search, async loading, multi-select, or an
 * option that needs more than text.
 */
export const NativeSelect = React.forwardRef<HTMLSelectElement, NativeSelectProps>(
  function NativeSelect({ className, invalid, children, ...props }, ref) {
    // No role declared, and this is the one caller that earns the omission
    //: the element really is a native `<select>`, which is what the
    // hook's no-role default exists for. Its implicit role is `combobox` — or
    // `listbox` under `multiple` — and both take `aria-required`, so the
    // default lands the attribute legally in both halves, while declaring
    // either role would be wrong for the other. The gate test allowlists this
    // file by name.
    const field = useFormField();
    return (
      <div className="relative">
        <select
          ref={ref}
          {...field}
          {...props}
          className={cn(
            FIELD_BOX,
            // Its own: a control height, the platform's arrow suppressed, and
            // the trailing room for the one this component draws instead.
            "text-foreground h-11 appearance-none pe-11",
            invalid || field["aria-invalid"] ? FIELD_EDGE_INVALID : FIELD_EDGE_REST,
            className,
          )}
        >
          {children}
        </select>
        <span
          aria-hidden="true"
          className="text-foreground-subtle pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 [&_svg]:size-4"
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
            <path
              d="M4.79 7.4L10 12.6l5.21-5.2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
    );
  },
);
