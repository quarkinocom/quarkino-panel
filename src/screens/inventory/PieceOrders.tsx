"use client";
import Link from "next/link";
import * as React from "react";

import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { getOrder } from "@/lib/api/generated/quarkino-operations";
import { usePage } from "@/lib/pages/PageProvider";

import type { Piece } from "./stock";

/** The orders this one piece was sold on, by their numbers. */
export function PieceOrders({ record }: { record: Piece }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const lines = record.orderLines ?? [];
  if (lines.length === 0) {
    // A piece sold before orders named their pieces was still sold.
    return (
      <p className="text-theme-sm text-foreground-muted">
        {words(record.state === "SOLD" ? "no-order-recorded" : "no-orders")}
      </p>
    );
  }
  return (
    <ItemGroup separated>
      {lines.map(({ id, order, orderId }) => (
        <Item key={id}>
          <ItemContent>
            <ItemTitle>
              {offered(getOrder) ? (
                <Link
                  href={`/commerce/orders/${encodeURIComponent(orderId)}`}
                  aria-label={words("open-order", { number: order?.orderNumber ?? orderId })}
                >
                  <bdi>{order?.orderNumber ?? orderId}</bdi>
                </Link>
              ) : (
                <bdi>{order?.orderNumber ?? orderId}</bdi>
              )}
            </ItemTitle>
          </ItemContent>
          {order?.createdAt && (
            <ItemActions>
              <RelativeTime value={order.createdAt} />
            </ItemActions>
          )}
        </Item>
      ))}
    </ItemGroup>
  );
}
