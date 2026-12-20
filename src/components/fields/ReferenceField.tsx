"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { type ComboboxFetcher, type ComboboxOption } from "@/components/ui/combobox";
import { ReferencePicker } from "@/components/ui/reference-picker";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asList, asText } from "./options";
import { useFieldServices } from "./services";

/**
 * A pointer at another record, searched on the server.
 *
 * `schema-forms` is specific about why this cannot be self-contained: the base
 * does not know resource names, so the search endpoint is passed in by the
 * caller. The resource itself comes out of the field's `config` — it is the
 * server describing its own form, and the base still never names one.
 *
 * The fetcher contract is `Combobox`'s, unchanged: `limit` so the cap reaches
 * the server rather than being applied to a full result set, and `signal` so a
 * superseded keystroke cannot land on top of a fresher one. That was built in
 * for exactly this field type.
 */
export function ReferenceField({
  field,
  value,
  onChange,
  disabled,
}: FieldControlProps<string | string[] | null>) {
  const t = useTranslations("forms");
  const { search } = useFieldServices();
  const config = field.config ?? {};
  const resource = typeof config.resource === "string" ? config.resource : "";
  const multiple = config.multiple === true;

  /**
   * A stored id is not in any result set until somebody searches for it.
   *
   * `Combobox` takes `selectedOptions` for this; without it an editing form
   * opens showing a raw id where a name should be, or worse, showing nothing
   * and looking empty.
   */
  const selected = React.useMemo<ComboboxOption[]>(() => {
    const labels = config.selectedLabels;
    const known = labels && typeof labels === "object" ? (labels as Record<string, string>) : {};
    const ids = multiple ? asList(value) : value ? [asText(value)] : [];
    return ids.map((id) => ({ value: id, label: known[id] ?? id }));
  }, [config.selectedLabels, multiple, value]);

  const fetcher = React.useCallback<ComboboxFetcher>(
    ({ query, limit, signal }) =>
      search ? search({ resource, query, limit, signal }) : Promise.resolve<ComboboxOption[]>([]),
    [search, resource],
  );

  if (!search || !resource) {
    // A reference with nowhere to look is not a picker with an empty list —
    // it is a wiring gap, and it should read as one.
    return <p className="text-theme-sm text-foreground-subtle">{t("no-search-service")}</p>;
  }

  return (
    // Through `ReferencePicker`, so the schema form and a screen that is not a
    // form cannot drift into two different pickers. The extra this buys over
    // the raw combobox is everything after the choice: the record's second
    // line, its state, and a way to open it — which is also why `readOnly`
    // rather than `disabled`: those three are the value, and a value
    // somebody is meant to read has to stay reachable.
    multiple ? (
      <ReferencePicker
        multiple
        fetcher={fetcher}
        selected={selected}
        value={asList(value)}
        disabled={disabled}
        readOnly={field.readOnly}
        onValueChange={(next) => onChange(next)}
      />
    ) : (
      <ReferencePicker
        fetcher={fetcher}
        selected={selected}
        value={value ? asText(value) : null}
        disabled={disabled}
        readOnly={field.readOnly}
        onValueChange={(next) => onChange(next)}
      />
    )
  );
}
