"use client";

import { Copy } from "lucide-react";
import * as React from "react";

import { CopyButton } from "@/components/ui/copy-button";
import { MissingValue } from "@/components/ui/missing-value";
import { cn } from "@/lib/cn";
import { identifierProps } from "@/lib/format";

/**
 * A code, or the absence of one and what that absence means.
 *
 * The same union `RelativeTime` uses, and for the same reason: a caller whose
 * value can be `null` has to say which absence it is, and forgetting is a type
 * error rather than a blank cell.
 */
export type CopyableValueContent =
  { value: string; absent?: string } | { value: string | null | undefined; absent: string };

export type CopyableValueProps = Omit<
  React.ComponentPropsWithoutRef<"span">,
  "children" | "onCopy"
> &
  CopyableValueContent & {
    /** What the copy control is called, already translated. */
    copyLabel: string;
    /** What it says once the value is on the clipboard, already translated. */
    copiedLabel: string;
  };

/**
 * A machine-readable value with the control that puts it on the clipboard.
 *
 * A tracking code, an account number, a request id, a key. Two of the sixteen
 * screens have a column of one, and every operator who has ever quoted one to
 * somebody else has retyped it wrong at least once.
 *
 * Three decisions, none of them stylistic:
 *
 * - **`identifierProps()`, not a font class.** The value is monospace and
 *   `tabular-nums` so a column of them lines up, and `dir="ltr"` so it is
 *   *isolated* from the row around it. Without that isolation a Latin code
 *   inside a Persian row is reordered on screen by the bidi algorithm, and an
 *   operator reading it aloud reads a different string from the one on the
 *   clipboard.
 * - **Latin digits, always.** `identifierProps` exists precisely because a
 *   code is not a quantity: `req_8f2c41ab` with Persian digits is a different
 *   string, and a panel that substituted them would have an operator quoting
 *   an identifier no server has ever heard of.
 * - **Clipping is acceptable here and nowhere else in this family.** A value
 *   too long for the column keeps its first characters, its full text in
 *   `title`, and the whole of it one press away — the copy control is what
 *   makes the ellipsis honest, and it is `shrink-0` so it can never be the
 *   thing that gets squeezed out.
 *
 * ```tsx
 * <CopyableValue
 *   value={row.reference}
 *   copyLabel={t("copy-reference")}
 *   copiedLabel={t("copied")}
 * />
 * ```
 */
export const CopyableValue = React.forwardRef<HTMLSpanElement, CopyableValueProps>(
  function CopyableValue({ value, absent, copyLabel, copiedLabel, className, ...props }, ref) {
    if (value === null || value === undefined || value === "") {
      // No control either. A copy button beside nothing is a control that
      // reports success at putting an empty string on the clipboard, which is
      // the failure mode `CopyButton`'s own source records for the two
      // hand-rolled versions it replaced.
      return <MissingValue reason={absent ?? ""} className={className} />;
    }

    const identifier = identifierProps();

    return (
      <span ref={ref} {...props} className={cn("flex min-w-0 items-center gap-1", className)}>
        <span
          {...identifier}
          title={value}
          className={cn("text-theme-sm min-w-0 truncate", identifier.className)}
        >
          {value}
        </span>
        <CopyButton
          value={value}
          // The square icon size, which is 36px and grows to 44 under a coarse
          // pointer through `Button`'s own base. `Button` suppresses the
          // written confirmation at this size and keeps the announced one, so
          // the control cannot change width mid-row — a confirmation is a word
          // and usually longer than the label it replaces.
          size="icon"
          variant="ghost"
          aria-label={copyLabel}
          copiedLabel={copiedLabel}
          className="shrink-0"
        >
          <Copy aria-hidden="true" className="size-4" />
        </CopyButton>
      </span>
    );
  },
);

export default CopyableValue;
