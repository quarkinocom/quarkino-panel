"use client";
import { useQueries } from "@tanstack/react-query";

import {
  listCountries,
  listCountryProvinces,
  listCurrencies,
  getShippingDescriptors,
  listCustomerGroups,
  listShippingCarriers,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi, useDetail } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer } from "@/lib/api/shapes";
import { minorUnitDigits } from "@/lib/format";
import type { FieldChoice } from "@/lib/pages/binding";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

/** The largest page a list answers. */
const PAGE = { pageSize: "100" };

/** One read, by the operation's own path. Nothing is asked while `enabled` is false. */
function useRead<T>(operation: Operation, query?: Record<string, string>, enabled = true) {
  const { config } = usePage();
  const key = query ? `${operation.path}?${new URLSearchParams(query)}` : operation.path;
  return useDetail<T>(resourceOf(config, operation), operation.path, key, { enabled }, query);
}

export interface Picked {
  options: FieldChoice[];
  /** The name of what a code stands for. A code nothing names stays a code. */
  name(code: string): string;
  /** Still being read. */
  loading: boolean;
  failed: boolean;
}

const picked = (
  options: FieldChoice[] | undefined,
  { isPending, isError }: { isPending: boolean; isError: boolean },
): Picked => ({
  options: options ?? [],
  name: (code) => options?.find(({ value }) => value === code)?.label ?? code,
  loading: isPending && !isError,
  failed: isError,
});

/**
 * The shop's own currency: the one marked as the default, while the panel counts
 * its smallest unit as the server does. Without it, an amount could be saved ten
 * or a hundred times too large.
 */
export function useShopCurrency(): { code: string | null; loading: boolean } {
  const read = useRead<Answer<"listCurrencies">>(listCurrencies, PAGE);
  const shop = read.data?.currencies.find(({ isDefault }) => isDefault);
  return {
    code: shop && minorUnitDigits(shop.code) === shop.minorUnit ? shop.code : null,
    loading: read.isPending && !read.isError,
  };
}

export function useCountries(enabled = true): Picked {
  const read = useRead<Answer<"listCountries">>(listCountries, undefined, enabled);
  return picked(
    read.data?.countries.map(({ code, name }) => ({ value: code, label: name })),
    read,
  );
}

/** The provinces of each country named, as ISO 3166-2 codes. */
export function useProvinces(countries: readonly string[]): Picked {
  const { config } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const answers = useQueries({
    queries: [...new Set(countries)].map((code) => {
      const path = fillPath(listCountryProvinces.path, { code });
      return {
        queryKey: queryKeys.detail(root, resourceOf(config, listCountryProvinces), path),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          api.request<Answer<"listCountryProvinces">>({ method: "GET", path, signal }),
      };
    }),
  });
  const options = answers.flatMap(
    ({ data }) => data?.provinces.map(({ code, name }) => ({ value: code, label: name })) ?? [],
  );
  return picked(options, {
    isPending: answers.some(({ isPending }) => isPending),
    isError: answers.some(({ isError }) => isError),
  });
}

/** Customer groups by their key, which is what a rule names. */
export function useGroups(enabled = true): Picked {
  const read = useRead<Answer<"listCustomerGroups">>(listCustomerGroups, PAGE, enabled);
  return picked(
    read.data?.groups.map(({ key, name }) => ({ value: key, label: name })),
    read,
  );
}

/** Carrier accounts by their key, which is what a rule names. */
export function useCarriers(enabled = true): Picked {
  const read = useRead<Answer<"listShippingCarriers">>(listShippingCarriers, PAGE, enabled);
  return picked(
    read.data?.carriers.map(({ key, name }) => ({ value: key, label: name })),
    read,
  );
}

export type Descriptors = Answer<"getShippingDescriptors">;
export type CarrierField = NonNullable<
  Descriptors["carrierProviders"][number]["configFields"]
>[number];

/**
 * What the server's registries hold for shipping: the product kinds, the time
 * zones, the rule types and the carrier providers, a module's included. One read
 * for the whole screen, which every part shares.
 */
export function useDescriptors(enabled = true) {
  const read = useRead<Descriptors>(getShippingDescriptors, undefined, enabled);
  return { data: read.data, loading: read.isPending && !read.isError, failed: read.isError };
}

/** The kinds commerce sells without a module, where the server's own list is not read. */
export const CORE_KINDS = ["PHYSICAL", "DIGITAL", "SERVICE"] as const;

/**
 * The product kinds a rule may name, with the server's own words for them. Until
 * they are read, or where they cannot be, the three commerce has, in the panel's.
 */
export function useProductKinds(): Picked {
  const { words } = usePage().reading;
  const descriptors = useDescriptors();
  const options =
    descriptors.data?.lists.productKinds ??
    CORE_KINDS.map((kind) => ({ value: kind, label: words(`product-kind.${kind}`) }));
  return picked(options, { isPending: descriptors.loading, isError: descriptors.failed });
}

/** The time zones a window may be read in, as the server lists them. */
export function useTimeZones(): Picked {
  const descriptors = useDescriptors();
  return picked(
    descriptors.data?.lists.timeZones.map((zone) => ({ value: zone, label: zone })),
    { isPending: descriptors.loading, isError: descriptors.failed },
  );
}

/**
 * The keys of a rule type's amounts that are in the currency of the order being
 * quoted, the tiers' own among them.
 */
export function useOrderCurrencyKeys(type: string): ReadonlySet<string> {
  const descriptors = useDescriptors();
  const fields = descriptors.data?.ruleTypes.find((one) => one.type === type)?.fields ?? [];
  return new Set(
    fields.flatMap(({ key, currency, fields: inner }) => [
      ...(currency === "order" ? [key] : []),
      ...(inner ?? []).flatMap((one) => (one.currency === "order" ? [`${key}.${one.key}`] : [])),
    ]),
  );
}

/** What a carrier provider declares of its settings; `null` where it declares nothing. */
export function useCarrierFields(provider: string | undefined): {
  fields: readonly CarrierField[] | null;
  loading: boolean;
  failed: boolean;
} {
  const descriptors = useDescriptors(Boolean(provider));
  const declared = descriptors.data?.carrierProviders.find(({ key }) => key === provider);
  return {
    fields: declared?.configFields ?? null,
    loading: Boolean(provider) && descriptors.loading,
    failed: Boolean(provider) && descriptors.failed,
  };
}
