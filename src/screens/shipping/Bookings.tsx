"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import * as React from "react";

import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import type { AppError } from "@/lib/api/app-error";
import { getOrder, listOrderDeliveries } from "@/lib/api/generated/quarkino-operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatDay } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";

import { paymentChip, stateChip } from "../orders/orders";

type Delivery = Row<"listOrderDeliveries", "deliveries">;

/** The largest page the list answers, and how many are read before saying there is more. */
const PAGE = 100;
const PAGES = 10;

/** The seat pressed: one day, one slot of one method. */
export interface Seat {
  day: string;
  methodId: string;
  slotId: string;
  /** What the slot is called. */
  slot: string;
}

/**
 * The orders waiting on one day and slot. The list is asked by day and method,
 * and has no slot to ask by, so the day is read whole and the slot picked here.
 */
export function Bookings({ seat }: { seat: Seat }) {
  const { day, methodId, slotId, slot } = seat;
  const { config, offered, reading } = usePage();
  const { locale, words } = reading;
  const api = useApi();
  const root = useKeyRoot();
  const read = useQuery<{ rows: Delivery[]; whole: boolean }, AppError>({
    queryKey: [
      ...queryKeys.resource(root, resourceOf(config, listOrderDeliveries)),
      "seat",
      day,
      methodId,
    ],
    queryFn: async ({ signal }) => {
      const rows: Delivery[] = [];
      for (let page = 1; page <= PAGES; page++) {
        const answer = await api.request<Answer<"listOrderDeliveries">>({
          method: listOrderDeliveries.method,
          path: listOrderDeliveries.path,
          query: {
            from: day,
            to: day,
            methodId,
            page: String(page),
            pageSize: String(PAGE),
          },
          signal,
        });
        rows.push(...answer.deliveries);
        if (rows.length >= answer.total || answer.deliveries.length === 0)
          return { rows, whole: true };
      }
      return { rows, whole: false };
    },
    enabled: offered(listOrderDeliveries),
  });
  if (!offered(listOrderDeliveries)) return null;
  const title = words("bookings-on", { day: formatDay(day, { locale, weekday: "short" }), slot });
  const rows = read.data?.rows.filter((one) => one.slotId === slotId) ?? [];
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h3 className="text-foreground font-medium">{title}</h3>
      {read.isError ? (
        <ReadFailure error={read.error} onRetry={() => void read.refetch()} />
      ) : !read.data ? (
        <SkeletonText lines={2} />
      ) : (
        <>
          {rows.length === 0 ? (
            <p className="text-theme-sm text-foreground-muted">{words("no-bookings")}</p>
          ) : (
            <ItemGroup separated aria-label={title}>
              {rows.map(({ order, recipient }) => (
                <Item key={order.id} className="flex-wrap">
                  <ItemContent className="min-w-40">
                    <ItemTitle>
                      {offered(getOrder) ? (
                        <Link href={`/commerce/orders/${encodeURIComponent(order.id)}`}>
                          <bdi>{order.orderNumber}</bdi>
                        </Link>
                      ) : (
                        <bdi>{order.orderNumber}</bdi>
                      )}
                    </ItemTitle>
                    {recipient && (
                      <span className="text-theme-sm text-foreground-muted">
                        <bdi>{recipient}</bdi>
                      </span>
                    )}
                  </ItemContent>
                  <ItemActions>
                    <Chips
                      chips={[
                        stateChip(order.status, reading),
                        paymentChip(order.paymentStatus, reading),
                      ]}
                    />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          )}
          {!read.data.whole && (
            <p className="text-theme-sm text-foreground-muted">
              {words("bookings-cut", { count: read.data.rows.length })}
            </p>
          )}
        </>
      )}
    </section>
  );
}
