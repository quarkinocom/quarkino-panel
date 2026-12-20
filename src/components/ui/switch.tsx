"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import * as React from "react";

import { useFormField } from "@/components/ui/form-field";
import { SWITCH_COARSE_REACH } from "@/components/ui/hit-slop";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

/**
 * `role="switch"` rather than a styled checkbox, and the knob travels with a
 * logical transform so it moves the right way in a right-to-left layout.
 *
 * **It is 44 × 24 drawn, and the block axis was 20px short of the floor until
 * it was fixed.** `responsive` asks for 44 × 44 under `(pointer: coarse)` and this file
 * contained the string `pointer-coarse` zero times — measured on
 * `/catalog/Switch`, thirteen switches, every one of them 44 × 24. One axis
 * already cleared it and the other never did, which is how it survived the
 * sweep: that one counted `Button` primitives, and this is not one.
 *
 * The target grows and the drawing does not, for the reason `hit-slop.ts`
 * records: `h-11 w-11` on a `rounded-full` control is a circle, and a switch
 * as tall as it is wide has stopped being a switch. Only under a finger —
 * expanding it for a mouse would have a switch in a stacked form reaching into
 * the field above it, for a pointer that never needed the help.
 */
export const Switch = React.forwardRef<
  React.ComponentRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(function Switch({ className, ...props }, ref) {
  // Declared so the hook will hand back `aria-readonly` — a switch is a
  // checkbox in ARIA's hierarchy and carries the state. `required` is
  // unaffected: `switch` was added to the hook's other list at the same time,
  // precisely so naming the role could not change a second attribute by
  // accident.
  const field = useFormField({ role: "switch" });
  const coarse = useMediaQuery("(pointer: coarse)");
  return (
    <SwitchPrimitive.Root
      ref={ref}
      {...field}
      {...props}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition",
        "bg-surface-raised data-[state=checked]:bg-primary",
        "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-50",
        // A read-only switch is not a faded one — a fade is what `disabled`
        // says here, and `schema-forms` keeps the two claims apart. What
        // changes is the promise: `globals.css` gives every enabled button
        // `cursor: pointer`, and a control that will refuse the click should
        // not be offering it.
        "aria-readonly:cursor-default",
        className,
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "bg-surface shadow-theme-xs pointer-events-none block h-5 w-5 rounded-full transition-transform",
          "translate-x-0.5 data-[state=checked]:translate-x-5.5",
          "rtl:-translate-x-0.5 rtl:data-[state=checked]:-translate-x-5.5",
        )}
      />
      {/* An invisible extension of the button's own hit area, inside the
          control so a tap on it is a tap on the control — no handler, nothing
          to keep in step. The same mechanism `Checkbox` uses, and it has to be
          a child rather than a sibling: a `<label>` around a `role="switch"`
          forwards nothing, because a `<button>` is not a labelable element.
          The block axis only; the inline one is already 44. */}
      {coarse && (
        <span
          aria-hidden="true"
          className="absolute"
          // `insetInline: 0` and not a negative: the inline axis is already 44
          // and does not need help, but an absolutely positioned span with no
          // inline offsets at all takes its width from its content, which is
          // none — a target 0px wide and 44px tall.
          style={{ insetInline: 0, insetBlock: -SWITCH_COARSE_REACH }}
        />
      )}
    </SwitchPrimitive.Root>
  );
});
