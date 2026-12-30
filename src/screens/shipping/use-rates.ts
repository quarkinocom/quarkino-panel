import { useQuery } from "@tanstack/react-query";
import * as React from "react";

import type { AppError } from "@/lib/api/app-error";
import {
  listShippingMethods,
  listShippingRates,
  listShippingZones,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer } from "@/lib/api/shapes";
import { resourceOf, usePage, useRecord } from "@/lib/pages/PageProvider";

import { zoneName, type Method, type Names, type Rate, type Zone } from "./shipping";

/** The largest page, and the most ids a list takes at once. */
const PAGE = 100;
/** Pages read before the page says it has not read them all. */
const PAGES = 10;

const asked = (ids: readonly string[]) => ({
  ids: ids.toSorted().slice(0, PAGE).join(","),
  pageSize: String(PAGE),
});

/** The names behind the ids of these rates. An id nothing answers stays an id. */
export function useNames(rates: readonly Rate[]): Names {
  const methodIds = [...new Set(rates.map(({ methodId }) => methodId))];
  const zoneIds = [...new Set(rates.map(({ zoneId }) => zoneId))];
  const { reading } = usePage();
  const { record: methods } = useRecord<readonly Method[]>(
    methodIds.length > 0
      ? {
          operation: listShippingMethods,
          query: () => asked(methodIds),
          pick: (answer: Answer<"listShippingMethods">) => answer.methods,
        }
      : undefined,
  );
  const { record: zones } = useRecord<readonly Zone[]>(
    zoneIds.length > 0
      ? {
          operation: listShippingZones,
          query: () => asked(zoneIds),
          pick: (answer: Answer<"listShippingZones">) => answer.zones,
        }
      : undefined,
  );
  return React.useMemo(
    () => ({
      method: (id) => methods?.find((one) => one.id === id)?.title ?? id,
      zone: (id) => {
        const zone = zones?.find((one) => one.id === id);
        return zone ? zoneName(zone, reading) : id;
      },
    }),
    [methods, reading, zones],
  );
}

/** Every rate of one method. */
export function useRatesOf(methodId: string) {
  const { config } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  return useQuery<{ rates: Rate[]; whole: boolean }, AppError>({
    queryKey: [...queryKeys.resource(root, resourceOf(config, listShippingRates)), "of", methodId],
    queryFn: async ({ signal }) => {
      const rates: Rate[] = [];
      for (let page = 1; page <= PAGES; page++) {
        const { items, total } = await api.list<Rate>(
          listShippingRates.path,
          listShippingRates.list,
          { ...emptyListQuery(PAGE), page, filters: { methodId } },
          signal,
        );
        rates.push(...items);
        if (rates.length >= total || items.length === 0) return { rates, whole: true };
      }
      return { rates, whole: false };
    },
  });
}
