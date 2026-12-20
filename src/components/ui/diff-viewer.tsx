"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { cn } from "@/lib/cn";
import { diffChange, type DiffResult } from "@/lib/audit/diff";
import type { FieldChange } from "@/lib/audit/types";

export interface DiffViewerProps extends React.ComponentPropsWithoutRef<"div"> {
  change: FieldChange;
}

/**
 * One field's before and after.
 *
 * Three renderings from one shape, because the server sends one shape: the
 * values are always `string | null`, and which of the three a value *is* is an
 * inference this component makes. So the inference is visible — a structured
 * value is drawn as a table of keys, a long one as marked-up prose, a short
 * one as two values side by side — rather than a tree appearing over a string
 * that happened to start with a brace.
 *
 * Colour is never the only signal. `a11y-rtl` and `dataviz` agree on this and
 * a diff is the easiest place in a panel to break it: added and removed are
 * marked with `+` and `−` and named in an `sr-only` word, so the change
 * survives greyscale, a colour-blind reader and a screen reader alike.
 *
 * **Values do not mirror.** A field's content is data, not interface: an id, a
 * URL, a JSON blob or an English product name inside a Persian panel keeps its
 * own direction, which is what `dir="auto"` on each value is for. The labels
 * around them follow the panel.
 */
export function DiffViewer({ change, className, ...props }: DiffViewerProps) {
  const t = useTranslations("audit");
  const result: DiffResult = React.useMemo(() => diffChange(change), [change]);

  return (
    <div {...props} className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-baseline gap-2">
        <span className="text-theme-xs text-foreground-muted font-medium">{change.label}</span>
        {change.truncated && (
          // Said, not hidden. An operator reading a cut value as the whole
          // value is worse than not showing it.
          <span className="text-theme-xs text-warning-strong bg-warning-subtle rounded-mark px-1">
            {t("truncated")}
          </span>
        )}
      </div>

      {result.kind === "unrecorded" ? (
        // A different fact from an empty-to-empty diff, and the one somebody
        // will come asking about.
        <p className="text-theme-xs text-foreground-subtle">{t("unrecorded")}</p>
      ) : result.kind === "scalar" ? (
        <div className="text-theme-sm flex flex-wrap items-center gap-2">
          <Value tone="removed" value={result.before} />
          {/* The arrow points the way the row is read.
              U+2192 is bidi-neutral, so it does not mirror on its own: in a
              right-to-left panel it kept pointing right, away from the value
              it was pointing at. Two glyphs and the `rtl:` variant, because a
              transform would also flip nothing else about it and this is a
              different character rather than a mirrored one. */}
          <span aria-hidden="true" className="text-foreground-subtle">
            <span className="rtl:hidden">→</span>
            <span className="hidden rtl:inline">←</span>
          </span>
          <Value tone="added" value={result.after} />
        </div>
      ) : result.kind === "structured" ? (
        <div className="overflow-x-auto">
          <table className="text-theme-xs w-full">
            <thead className="sr-only">
              <tr>
                <th scope="col">{t("field")}</th>
                <th scope="col">{t("before")}</th>
                <th scope="col">{t("after")}</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.key} className={cn(!row.changed && "text-foreground-subtle")}>
                  <th scope="row" className="py-1 pe-3 text-start font-medium">
                    <span dir="auto">{row.key}</span>
                  </th>
                  <td className="py-1 pe-3">
                    {row.changed ? (
                      <Value tone="removed" value={row.before} />
                    ) : (
                      <Bare value={row.before} />
                    )}
                  </td>
                  <td className="py-1">
                    {row.changed ? (
                      <Value tone="added" value={row.after} />
                    ) : (
                      <Bare value={row.after} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p dir="auto" className="text-theme-sm whitespace-pre-wrap">
          {result.segments.map((segment, index) =>
            segment.type === "same" ? (
              <span key={index}>{segment.value}</span>
            ) : (
              <span
                key={index}
                className={cn(
                  "rounded-mark",
                  segment.type === "added"
                    ? "bg-success-subtle text-success-strong"
                    : "bg-danger-subtle text-danger-strong line-through",
                )}
              >
                <span className="sr-only">
                  {segment.type === "added" ? t("added") : t("removed")}{" "}
                </span>
                {segment.value}
              </span>
            ),
          )}
        </p>
      )}
    </div>
  );
}

/** A value with its state marked in a glyph and a word, not only in a colour. */
function Value({ tone, value }: { tone: "added" | "removed"; value: string | null }) {
  const t = useTranslations("audit");
  const added = tone === "added";

  if (value === null) {
    // Unset is not the empty string, and rendering it as one hides a real
    // difference between "was blank" and "was not there".
    return <span className="text-foreground-subtle text-theme-xs italic">{t("unset")}</span>;
  }

  return (
    <span
      className={cn(
        "rounded-mark px-1.5 py-0.5",
        added ? "bg-success-subtle text-success-strong" : "bg-danger-subtle text-danger-strong",
      )}
    >
      <span className="sr-only">{added ? t("added") : t("removed")} </span>
      <span aria-hidden="true" className="me-1 font-mono">
        {added ? "+" : "−"}
      </span>
      <span dir="auto">{value}</span>
    </span>
  );
}

function Bare({ value }: { value: string | null }) {
  const t = useTranslations("audit");
  return value === null ? (
    <span className="italic">{t("unset")}</span>
  ) : (
    <span dir="auto">{value}</span>
  );
}
