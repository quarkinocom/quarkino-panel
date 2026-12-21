"use client";
import * as React from "react";

import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { usePage } from "@/lib/pages/PageProvider";

import type { Piece } from "./stock";

/** The orders this one piece was sold on, by their numbers. */
export function PieceOrders({ record }: { record: Piece }) {
  const { words } = usePage().reading;
  const lines = record.orderLines ?? [];
  if (lines.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-orders")}</p>;
  }
  return (
    <ItemGroup separated>
      {lines.map(({ id, order, orderId }) => (
        <Item key={id}>
          <ItemContent>
            <ItemTitle>
              <bdi>{order?.orderNumber ?? orderId}</bdi>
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
