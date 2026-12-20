"use client";

import * as React from "react";

import { CopyButton } from "@/components/ui/copy-button";
import { scrollRegion } from "@/components/ui/scroll-region";
import { cn } from "@/lib/cn";

interface CodeBlockBase extends Omit<React.ComponentPropsWithoutRef<"div">, "children"> {
  /** The source. Never translated — code is not language. */
  code: string;
  /**
   * The words on the copy control, and what it says once it has copied.
   * Required together, because a copy button with no name is an icon nobody
   * can identify and one that never confirms is a button that looks broken.
   */
  copy?: { label: string; copiedLabel: string };
  /** Number the lines. Off by default: a four-line sample does not need them. */
  lineNumbers?: boolean;
  /** 1-based lines to mark — the one that matters in a sample of twenty. */
  highlightLines?: readonly number[];
  /**
   * Cap the height and let it scroll, in lines rather than pixels. A pixel cap
   * is a guess about the font that stops being true the moment the panel is
   * re-branded; `LINE_HEIGHT` below is the one the block actually sets.
   */
  maxLines?: number;
}

/**
 * The block is a tab stop, so it has a name: `label` when given, else
 * the `caption`. One of the two is required, which is a type rather than a
 * rule somebody has to remember.
 */
export type CodeBlockProps = CodeBlockBase &
  (
    | {
        /**
         * A filename or a label above the block. Already translated where it
         * is words; a filename is not.
         */
        caption: string;
        /** What the block is, when the caption alone does not say it. */
        label?: string;
      }
    | { caption?: undefined; label: string }
  );

/**
 * The line box every row is drawn in, and the unit `maxLines` counts.
 *
 * Set here rather than inherited: `--text-theme-xs--line-height` is 18px, and a
 * cap computed from a line height the block does not itself impose is a cap
 * that is wrong by a third the moment a token moves. `leading-6` is the class
 * for it and `1.5rem` is the number in the arithmetic — they have to agree, so
 * they are written next to each other.
 */
const LINE_HEIGHT = "1.5rem";

/**
 * A block of code, shown as code.
 *
 * **It does not colour anything, and that is the decision rather than an
 * omission.** `shiki` is the library these blocks are built on and it is
 * roughly 11 MB unpacked — `@shikijs/langs` alone is 8.25 MB — against 116
 * samples in this repository, every one of them TSX. It cannot be server-only
 * where it would be used either: the catalogue's entry view is a client
 * component. A fork with real API documentation in several languages should
 * add it there, at build time, where the languages are known.
 *
 * **Direction is the part that is easy to get wrong.** A code sample starts on
 * the left whatever the page does, so the block is `dir="ltr"` and the copy
 * control sits *above* it rather than floating on the logical end edge — where,
 * in a right-to-left panel, it would land exactly on the first characters of
 * every line.
 *
 * A highlighted line is marked by a background **and** a bar on its inline
 * start. Colour alone is the thing `a11y-rtl` forbids, and a highlight is
 * precisely the case where a reader is being told *this line, not the others*.
 */
export const CodeBlock = React.forwardRef<HTMLDivElement, CodeBlockProps>(function CodeBlock(
  {
    code,
    caption,
    label,
    copy,
    lineNumbers = false,
    highlightLines,
    maxLines,
    className,
    ...props
  },
  ref,
) {
  const marked = React.useMemo(() => new Set(highlightLines ?? []), [highlightLines]);
  // Split for the numbers and the marks. A trailing newline would otherwise
  // draw an empty numbered row that is not in the source.
  const lines = React.useMemo(() => code.replace(/\n$/, "").split("\n"), [code]);
  const plain = marked.size === 0 && !lineNumbers;

  return (
    <div
      ref={ref}
      {...props}
      className={cn("border-border rounded-panel overflow-hidden border", className)}
    >
      {(caption || copy) && (
        <div className="border-border bg-surface flex items-center justify-between gap-2 border-b px-3 py-1">
          {/* A filename is a Latin identifier and truncates from the wrong end
              under `fa` without this — the same fact `identifierProps` records. */}
          <span
            dir="ltr"
            className="text-theme-xs text-foreground-subtle min-w-0 truncate font-mono"
          >
            {caption}
          </span>
          {copy && (
            <CopyButton
              size="sm"
              value={code}
              copiedLabel={copy.copiedLabel}
              className="text-theme-xs shrink-0 px-2 py-1"
            >
              {copy.label}
            </CopyButton>
          )}
        </div>
      )}

      <pre
        dir="ltr"
        /**
         * Focusable, because it scrolls — `TableScroll` and `ScrollArea`'s
         * bargain, for the same reason and at the same price.
         *
         * A block wider than its column, or capped by `maxLines`, can be
         * scrolled with a pointer and not with a keyboard, which is WCAG 2.1.1
         * and what axe's `scrollable-region-focusable` reports. Measured on the
         * catalogue page: the rule fires on `long` and `overflow` and not on
         * `default`, so it is exactly the states that scroll.
         *
         * Unconditional rather than measured. Whether the block scrolls is a
         * fact about the *rendered* width — a line one character too long for
         * the column overflows and nothing in the props says so — so a
         * `tabIndex` computed from `maxLines` would be right vertically and
         * wrong horizontally, which is the half a reader actually hits. The
         * cost is one tab stop per block — which is a named region, so the
         * stop says which block it is.
         */
        {...scrollRegion(label ?? caption ?? "")}
        style={maxLines ? { maxHeight: `calc(${maxLines} * ${LINE_HEIGHT} + 2rem)` } : undefined}
        className={cn(
          "bg-surface-sunken text-theme-xs text-foreground-muted overflow-auto font-mono leading-6",
          "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
          plain ? "p-4" : "py-4",
        )}
      >
        {plain ? (
          code
        ) : (
          <code className="block">
            {lines.map((line, index) => {
              const number = index + 1;
              const hit = marked.has(number);
              return (
                <span
                  key={number}
                  className={cn(
                    "flex px-4",
                    // The bar is the half that survives a reader who cannot see
                    // the fill, and it is on the *inline* start so it stays
                    // beside the first character in either direction — the
                    // block is `ltr`, so that is the left, and it stays the
                    // left when the page is not.
                    hit && "bg-primary-subtle border-primary border-s-2 ps-3.5",
                  )}
                >
                  {lineNumbers && (
                    <span
                      aria-hidden="true"
                      className="text-foreground-subtle me-4 inline-block w-8 shrink-0 text-end tabular-nums select-none"
                    >
                      {number}
                    </span>
                  )}
                  {/* A zero-width space so an empty line keeps its height and
                      its number rather than collapsing the row. */}
                  <span className="min-w-0 whitespace-pre">{line || "​"}</span>
                </span>
              );
            })}
          </code>
        )}
      </pre>
    </div>
  );
});
