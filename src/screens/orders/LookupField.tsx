"use client";
import * as React from "react";

import { Combobox, type ComboboxFetcher } from "@/components/ui/combobox";
import { FormField } from "@/components/ui/form-field";
import { useApi } from "@/lib/api/react/hooks";
import { usePage } from "@/lib/pages/PageProvider";

import { SEARCH_FROM, SEARCH_TO, type Lookup } from "./desk";

/** Finds one thing the desk needs, and hands over all the server said of it. */
export function LookupField<Found>({
  lookup,
  value,
  error,
  onChoose,
}: {
  lookup: Lookup<Found>;
  value: Found | null;
  error?: string;
  onChoose: (found: Found | null) => void;
}) {
  const api = useApi();
  const { reading } = usePage();
  const known = React.useRef(new Map<string, Found>());
  const fetcher = React.useCallback<ComboboxFetcher>(
    async ({ query, signal }) => {
      const q = query.trim().slice(0, SEARCH_TO);
      if (q.length < SEARCH_FROM) return [];
      const answer = await api.request<unknown>({
        method: "GET",
        path: lookup.operation.path,
        query: { q },
        signal,
      });
      return lookup.pick(answer as never).map((found) => {
        const option = lookup.option(found, reading);
        known.current.set(option.value, found);
        return option;
      });
    },
    [api, lookup, reading],
  );
  const chosen = value && lookup.option(value, reading);
  return (
    <FormField
      label={reading.words(lookup.label)}
      description={reading.words(lookup.help)}
      error={error}
    >
      <Combobox
        fetcher={fetcher}
        minChars={SEARCH_FROM}
        value={chosen?.value ?? null}
        selectedOptions={chosen ? [chosen] : []}
        onValueChange={(id) => onChoose(id === null ? null : (known.current.get(id) ?? null))}
      />
    </FormField>
  );
}
