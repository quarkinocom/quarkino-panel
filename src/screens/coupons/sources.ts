"use client";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import * as React from "react";

import type { ComboboxOption } from "@/components/ui/combobox";
import type { AppError } from "@/lib/api/app-error";
import {
  listContentTypes,
  listCountries,
  listCouponRuleTypes,
  listCurrencies,
  listCustomerGroups,
  listDivisions,
  listEntries,
  listUsers,
  searchDivisions,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery, type ListQuery } from "@/lib/api/list-query";
import type { Operation } from "@/lib/api/operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer, Row } from "@/lib/api/shapes";
import type { ApiClient } from "@/lib/api/transport";
import { currencyName, regionName } from "@/lib/format";

import {
  isSet,
  rowSettings,
  rowsOf,
  typeOf,
  type RuleRow,
  type RuleType,
  type Setting,
} from "./rules";

type Entry = Row<"listEntries", "entries">;
type Group = Row<"listCustomerGroups", "groups">;
type Place = Row<"listDivisions", "divisions">;
type Found = Row<"searchDivisions", "divisions">;
export type Currency = Row<"listCurrencies", "currencies">;
type ContentType = Row<"listContentTypes", "contentTypes">;
type User = Row<"listUsers", "users">;
type Country = Row<"listCountries", "countries">;

/** What a setting's ids name, as the rule types describe it. */
export type RefersTo = NonNullable<Setting["refersTo"]>;

/**
 * The content types whose entries a coupon's lists name: a cart line's
 * `productId`, the entries a product points at as its collections, and the
 * entry its `brand` holds.
 */
const ENTRY_TYPES = ["product", "collection", "brand"] as const;
type EntryWhat = (typeof ENTRY_TYPES)[number];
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
const userOption = ({ id, firstName, lastName, email }: User): ComboboxOption => ({
  value: id,
  label: [firstName, lastName].filter(Boolean).join(" ") || email || id,
});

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
  locale = "en",
): Record<RefersTo, PickSource> {
  // Named in the reader's language: the server names them once, in its own.
  const currencyOption = ({ code, name }: Currency) => ({
    value: code,
    label: currencyName(code, name, { locale }),
  });
  const countryOption = ({ code, name }: Country) => ({
    value: code,
    label: regionName(code, name, { locale }),
  });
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
  const countries = async (signal: AbortSignal) =>
    (
      await api.request<Answer<"listCountries">>({
        method: "GET",
        path: listCountries.path,
        signal,
      })
    ).countries.map(countryOption);
  const match = (rows: ComboboxOption[], query: string) => {
    const wanted = query.toLowerCase();
    return rows.filter(
      (row) => row.label.toLowerCase().includes(wanted) || row.value.toLowerCase() === wanted,
    );
  };
  return {
    product: entries("product"),
    collection: entries("collection"),
    brand: entries("brand"),
    customer_group: all(listCustomerGroups, groupOption),
    currency: all(listCurrencies, currencyOption),
    country: {
      search: async (query, limit, signal) => match(await countries(signal), query).slice(0, limit),
      named: async (ids, signal) => narrowed(await countries(signal), ids),
    },
    // A customer is found by what the operator types; a list names them by id, a hundred at most.
    user: {
      search: async (query, limit, signal) =>
        (
          await ask<User>(
            api,
            listUsers,
            { ...emptyListQuery(limit), ...(query && { search: query }) },
            signal,
          )
        ).map(userOption),
      named: async (ids, signal) =>
        narrowed(
          (
            await ask<User>(
              api,
              listUsers,
              { ...emptyListQuery(ALL), filters: { ids: ids.slice(0, ALL).join(",") } },
              signal,
            )
          ).map(userOption),
          ids,
        ),
    },
    division: {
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

/** The pickers, once the content type of a product is known. */
export function usePickSources(): Record<RefersTo, PickSource> {
  const api = useApi();
  const locale = useLocale();
  const root = useKeyRoot();
  const types = useQuery({
    queryKey: queryKeys.list(root, "coupon-rules#content-types", emptyListQuery(ALL)),
    queryFn: ({ signal }) => ask<ContentType>(api, listContentTypes, emptyListQuery(ALL), signal),
    retry: false,
  });
  const idOf = (key: string) => types.data?.find((one) => one.key === key)?.id;
  const [product, collection, brand] = ENTRY_TYPES.map(idOf);
  // Kept between renders: a picker searches again when its source changes.
  return React.useMemo(
    () => sourcesOf(api, { product, collection, brand }, locale),
    [api, product, collection, brand, locale],
  );
}

/** The names of what a picked condition holds, read once per set of ids. */
export function usePickedNames(
  source: PickSource,
  what: RefersTo,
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

const PICKED: readonly RefersTo[] = [
  "product",
  "collection",
  "brand",
  "customer_group",
  "division",
  "currency",
  "user",
  "country",
];

/** The ids a value of a setting holds. */
const idsIn = (value: unknown): string[] =>
  typeof value === "string" && value
    ? [value]
    : Array.isArray(value)
      ? value.filter((one): one is string => typeof one === "string")
      : [];

/** Every id the rows name, by what it names. */
export function pickedIds(
  rows: readonly RuleRow[],
  types: readonly RuleType[],
): Record<RefersTo, string[]> {
  const found = Object.fromEntries(PICKED.map((what) => [what, new Set<string>()])) as Record<
    RefersTo,
    Set<string>
  >;
  const take = (setting: Setting, value: unknown) => {
    if (setting.refersTo && isSet(value))
      for (const id of idsIn(value)) found[setting.refersTo].add(id);
  };
  for (const row of rows) {
    for (const setting of typeOf(types, row.type)?.settings ?? []) {
      const value = row.config[setting.name];
      take(setting, value);
      if (setting.kind === "rows")
        for (const one of rowsOf(value))
          for (const inner of rowSettings(setting)) take(inner, one[inner.name]);
    }
  }
  return Object.fromEntries(PICKED.map((what) => [what, [...found[what]]])) as Record<
    RefersTo,
    string[]
  >;
}

/** The names of everything the rows picked, by `<refersTo>:<id>`. */
export function usePickedNamesOf(
  sources: Record<RefersTo, PickSource>,
  rows: readonly RuleRow[],
  types: readonly RuleType[],
): Record<string, string> {
  const ids = pickedIds(rows, types);
  // One read per kind, always in the same order.
  const product = usePickedNames(sources.product, "product", ids.product);
  const collection = usePickedNames(sources.collection, "collection", ids.collection);
  const brand = usePickedNames(sources.brand, "brand", ids.brand);
  const customerGroup = usePickedNames(
    sources.customer_group,
    "customer_group",
    ids.customer_group,
  );
  const division = usePickedNames(sources.division, "division", ids.division);
  const currency = usePickedNames(sources.currency, "currency", ids.currency);
  const user = usePickedNames(sources.user, "user", ids.user);
  const country = usePickedNames(sources.country, "country", ids.country);
  const read: Record<RefersTo, readonly ComboboxOption[]> = {
    product,
    collection,
    brand,
    customer_group: customerGroup,
    division,
    currency,
    user,
    country,
  };
  const names: Record<string, string> = {};
  for (const what of PICKED)
    for (const one of read[what]) names[`${what}:${one.value}`] = one.label;
  return names;
}

/** The rule types the server registers, which decide every row the field draws. */
export function useRuleTypes() {
  const api = useApi();
  const root = useKeyRoot();
  const answer = useQuery<Answer<"listCouponRuleTypes">, AppError>({
    queryKey: queryKeys.detail(root, "coupon-rules#types", listCouponRuleTypes.path),
    queryFn: ({ signal }) =>
      api.request<Answer<"listCouponRuleTypes">>({
        method: "GET",
        path: listCouponRuleTypes.path,
        signal,
      }),
    retry: false,
  });
  return {
    types: answer.data?.items,
    loading: answer.isPending,
    error: answer.error,
    retry: () => void answer.refetch(),
  };
}
