"use client";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";

import type { ComboboxOption } from "@/components/ui/combobox";
import {
  listContentTypes,
  listCurrencies,
  listCustomerGroups,
  listDivisions,
  listEntries,
  searchDivisions,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery, type ListQuery } from "@/lib/api/list-query";
import type { Operation } from "@/lib/api/operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Row } from "@/lib/api/shapes";
import type { ApiClient } from "@/lib/api/transport";

import type { What } from "./rules";

type Entry = Row<"listEntries", "entries">;
type Group = Row<"listCustomerGroups", "groups">;
type Place = Row<"listDivisions", "divisions">;
type Found = Row<"searchDivisions", "divisions">;
export type Currency = Row<"listCurrencies", "currencies">;
type ContentType = Row<"listContentTypes", "contentTypes">;

/**
 * The content types whose entries a coupon's lists name: a cart line's
 * `productId`, the entries a product points at as its collections, and the
 * entry its `brand` holds.
 */
const ENTRY_TYPES = { products: "product", collections: "collection", brands: "brand" } as const;
type EntryWhat = keyof typeof ENTRY_TYPES;
/** As many as one page holds: the lists picked from all at once are short. */
const ALL = 100;

const ask = async <T>(
  api: ApiClient,
  operation: Operation,
  query: ListQuery,
  signal?: AbortSignal,
): Promise<T[]> => (await api.list<T>(operation.path, operation.list!, query, signal)).items;

const entryOption = ({ id, title, slug }: Entry): ComboboxOption | null =>
  id ? { value: id, label: title || slug || id } : null;
const placeOption = ({ id, name }: Place | Found): ComboboxOption => ({ value: id, label: name });
const groupOption = ({ key, name }: Group) => ({ value: key, label: name });
const currencyOption = ({ code, name }: Currency) => ({ value: code, label: `${name} (${code})` });

/** Where each list the conditions pick from is read. */
export interface PickSource {
  /** What the operator typed, and what matches it. */
  search(query: string, limit: number, signal: AbortSignal): Promise<ComboboxOption[]>;
  /** The names of what is already chosen. */
  named(ids: readonly string[], signal: AbortSignal): Promise<ComboboxOption[]>;
}

const narrowed = (rows: readonly ComboboxOption[], ids: readonly string[]) =>
  rows.filter((row) => ids.includes(row.value));

export function sourcesOf(
  api: ApiClient,
  types: Partial<Record<EntryWhat, string>>,
): Record<PickWhat, PickSource> {
  const entries = (what: EntryWhat): PickSource => ({
    // Nothing is offered until the type is known: every entry of the site is not a product.
    search: async (query, limit, signal) =>
      types[what]
        ? (
            await ask<Entry>(
              api,
              listEntries,
              {
                ...emptyListQuery(limit),
                filters: { contentTypeId: types[what] },
                ...(query && { search: query }),
              },
              signal,
            )
          ).flatMap((row) => entryOption(row) ?? [])
        : [],
    named: async (ids, signal) =>
      narrowed(
        (
          await ask<Entry>(
            api,
            listEntries,
            { ...emptyListQuery(ALL), filters: { ids: ids.join(",") } },
            signal,
          )
        ).flatMap((row) => entryOption(row) ?? []),
        ids,
      ),
  });
  const all = <T>(operation: Operation, option: (row: T) => ComboboxOption): PickSource => {
    const read = async (query: string, signal: AbortSignal) =>
      (
        await ask<T>(
          api,
          operation,
          { ...emptyListQuery(ALL), ...(query && { search: query }) },
          signal,
        )
      ).map(option);
    return {
      search: (query, _limit, signal) => read(query, signal),
      named: async (ids, signal) => narrowed(await read("", signal), ids),
    };
  };
  return {
    products: entries("products"),
    collections: entries("collections"),
    brands: entries("brands"),
    groups: all(listCustomerGroups, groupOption),
    currency: all(listCurrencies, currencyOption),
    regions: {
      // The search needs words; before any, the places at the top are offered.
      search: async (query, limit, signal) =>
        query
          ? (
              await ask<Found>(
                api,
                searchDivisions,
                { ...emptyListQuery(limit), search: query },
                signal,
              )
            ).map(placeOption)
          : (
              await ask<Place>(
                api,
                listDivisions,
                { ...emptyListQuery(limit), sort: [{ field: "depth", dir: "asc" }] },
                signal,
              )
            ).map(placeOption),
      named: async (ids, signal) =>
        narrowed(
          (
            await ask<Place>(
              api,
              listDivisions,
              { ...emptyListQuery(ALL), filters: { ids: ids.join(",") } },
              signal,
            )
          ).map(placeOption),
          ids,
        ),
    },
  };
}

export type PickWhat = Extract<
  What,
  "products" | "collections" | "brands" | "groups" | "regions" | "currency"
>;

/** The pickers, once the content type of a product is known. */
export function usePickSources(): Record<PickWhat, PickSource> {
  const api = useApi();
  const root = useKeyRoot();
  const types = useQuery({
    queryKey: queryKeys.list(root, "coupon-rules#content-types", emptyListQuery(ALL)),
    queryFn: ({ signal }) => ask<ContentType>(api, listContentTypes, emptyListQuery(ALL), signal),
    retry: false,
  });
  const idOf = (key: string) => types.data?.find((one) => one.key === key)?.id;
  const [products, collections, brands] = [
    idOf(ENTRY_TYPES.products),
    idOf(ENTRY_TYPES.collections),
    idOf(ENTRY_TYPES.brands),
  ];
  // Kept between renders: a picker searches again when its source changes.
  return React.useMemo(
    () => sourcesOf(api, { products, collections, brands }),
    [api, products, collections, brands],
  );
}

/** The names of what a picked condition holds, read once per set of ids. */
export function usePickedNames(
  source: PickSource,
  what: PickWhat,
  ids: readonly string[],
): readonly ComboboxOption[] {
  const root = useKeyRoot();
  const sorted = [...ids].sort();
  const named = useQuery({
    queryKey: queryKeys.list(root, `coupon-rules#${what}#${sorted.join(",")}`, emptyListQuery(ALL)),
    queryFn: ({ signal }) => source.named(sorted, signal),
    enabled: sorted.length > 0,
    retry: false,
  });
  return named.data ?? [];
}

/** The shop's own currency, which a coupon's amounts are written in. */
export function useShopCurrency(): {
  currency: Currency | null;
  loading: boolean;
  failed: boolean;
} {
  const api = useApi();
  const root = useKeyRoot();
  const answer = useQuery({
    queryKey: queryKeys.list(root, "coupon-rules#currencies", emptyListQuery(ALL)),
    queryFn: ({ signal }) => ask<Currency>(api, listCurrencies, emptyListQuery(ALL), signal),
    retry: false,
  });
  const rows = answer.data ?? [];
  return {
    currency: rows.find((one) => one.isDefault) ?? null,
    loading: answer.isPending,
    failed: answer.isError || (answer.isSuccess && !rows.some((one) => one.isDefault)),
  };
}

const PICKED: readonly PickWhat[] = [
  "products",
  "collections",
  "brands",
  "groups",
  "regions",
  "currency",
];

/** The names of everything the conditions picked, by `<what>:<id>`. */
export function usePickedNamesOf(
  sources: Record<PickWhat, PickSource>,
  conditions: readonly { what: string; ids: readonly string[] }[],
): Record<string, string> {
  const idsOf = (what: PickWhat) => [
    ...new Set(conditions.filter((one) => one.what === what).flatMap((one) => one.ids)),
  ];
  // One read per kind, always in the same order.
  const products = usePickedNames(sources.products, "products", idsOf("products"));
  const collections = usePickedNames(sources.collections, "collections", idsOf("collections"));
  const brands = usePickedNames(sources.brands, "brands", idsOf("brands"));
  const groups = usePickedNames(sources.groups, "groups", idsOf("groups"));
  const regions = usePickedNames(sources.regions, "regions", idsOf("regions"));
  const currency = usePickedNames(sources.currency, "currency", idsOf("currency"));
  const read = { products, collections, brands, groups, regions, currency };
  const names: Record<string, string> = {};
  for (const what of PICKED)
    for (const one of read[what]) names[`${what}:${one.value}`] = one.label;
  return names;
}
