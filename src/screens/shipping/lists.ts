"use client";
import { useQueries } from "@tanstack/react-query";

import {
  listCountries,
  listCountryProvinces,
  listCurrencies,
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
