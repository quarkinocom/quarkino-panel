"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Combobox, type ComboboxFetcher, type ComboboxOption } from "@/components/ui/combobox";
import { cn } from "@/lib/cn";

/**
 * What a chosen reference *is*, beyond its id.
 *
 * The whole difference between a picker and a text box full of identifiers:
 * an operator choosing a record needs to see which record it is after they
 * have chosen it, not only while the list is open.
 */
export interface ReferenceRecord extends ComboboxOption {
  /** Where the record lives. Rendered as a link when the caller supplies one. */
  href?: string;
  /** A short state — draft, archived, suspended. Already translated. */
  badge?: string;
}

interface ReferencePickerBase {
  /** `({ query, limit, signal }) => Promise<ReferenceRecord[]>` — Combobox's contract. */
  fetcher: ComboboxFetcher;
  /**
   * Records already chosen, by id.
   *
   * A stored id is in no result set until somebody searches for it, so without
   * these an editing form opens showing a raw id where a name should be — or
   * shows nothing and looks empty.
   */
  selected: readonly ReferenceRecord[];
  disabled?: boolean;
  /**
   * Passed straight to the combobox. Not `disabled`: the chosen records and
   * the link that opens them are the point of this control, and a value
   * somebody is meant to read has to stay reachable. See `schema-forms`.
   */
  readOnly?: boolean;
  className?: string;
}

/**
 * One or several, settled in the type.
 *
 * The same discriminated union `Combobox` uses, and for the same reason: a
 * `multiple` picker whose `onValueChange` takes a single string is a bug that
 * only appears when somebody picks a second record. It should not compile.
 */
export type ReferencePickerProps = ReferencePickerBase &
  (
    | { multiple: true; value: readonly string[]; onValueChange: (value: string[]) => void }
    | { multiple?: false; value: string | null; onValueChange: (value: string | null) => void }
  );

/**
 * A pointer at another record.
 *
 * Built on the async `Combobox` rather than beside it — `limit` so the cap
 * reaches the server instead of being applied to a full result set, and
 * `signal` so a superseded keystroke cannot land on a fresher one. That
 * contract was built for exactly this.
 *
 * What this adds over the raw combobox is everything after the choice: the
 * chosen records are listed with their second line, their state, and a link to
 * open them. `ReferenceField` renders through this too, so the schema form and
 * a screen that is not a form cannot drift into two different pickers.
 */
export function ReferencePicker(props: ReferencePickerProps) {
  const { fetcher, selected, value, disabled, readOnly, className } = props;
  const t = useTranslations("forms");

  const chosen = React.useMemo(() => {
    const ids = Array.isArray(value) ? value : value ? [value] : [];
    return ids
      .map((id) => selected.find((record) => record.value === id))
      .filter((record): record is ReferenceRecord => !!record);
  }, [value, selected]);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {props.multiple ? (
        <Combobox
          multiple
          fetcher={fetcher}
          selectedOptions={[...selected]}
          value={[...props.value]}
          disabled={disabled}
          readOnly={readOnly}
          onValueChange={props.onValueChange}
        />
      ) : (
        <Combobox
          fetcher={fetcher}
          selectedOptions={[...selected]}
          value={props.value}
          disabled={disabled}
          readOnly={readOnly}
          onValueChange={props.onValueChange}
        />
      )}

      {/* Only where there is more to say than the name the combobox already
          shows. A second row repeating the label is noise. */}
      {chosen.some((record) => record.description || record.href || record.badge) && (
        <ul className="flex flex-col gap-1">
          {chosen.map((record) => (
            <li
              key={record.value}
              className="border-border text-theme-xs rounded-control flex items-center gap-2 border px-2 py-1.5"
            >
              <span className="min-w-0 flex-1">
                <span dir="auto" className="text-foreground block truncate font-medium">
                  {record.label}
                </span>
                {record.description && (
                  <span dir="auto" className="text-foreground-subtle block truncate">
                    {record.description}
                  </span>
                )}
              </span>
              {record.badge && (
                <span className="bg-surface-raised text-foreground-muted rounded-control shrink-0 px-1.5 py-0.5">
                  {record.badge}
                </span>
              )}
              {record.href && (
                <Link
                  href={record.href}
                  className="text-primary-strong focus-visible:outline-ring shrink-0 underline focus-visible:outline-2"
                >
                  {t("open-record")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
