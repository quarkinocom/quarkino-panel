"use client";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { listCases, listOrders, listSubmissions } from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { formatNumber } from "@/lib/format";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { ordersOf, type Person } from "./people";

/** Somebody else's cases ask for more than one's own do, which the operation does not say. */
const THEIR_CASES = {
  ...listCases,
  access: { kind: "permission", permission: "supervision.list" },
} as const satisfies Operation;

const LISTS = [
  { id: "orders", icon: "bag", path: "/commerce/orders", asks: [listOrders] },
  { id: "submissions", icon: "inbox", path: "/engagement/submissions", asks: [listSubmissions] },
  { id: "cases", icon: "folder", path: "/engagement/cases", asks: [listCases, THEIR_CASES] },
] as const;

/** The organisation's own lists, narrowed to this person: those the operator may read. */
export function TheirRecords({ record: person }: { record: Person }) {
  const { offered, reading } = usePage();
  const { words, locale } = reading;
  const orders = ordersOf(person);
  const lists = LISTS.filter(({ asks }) => asks.every(offered));
  if (lists.length === 0)
    return <p className="text-theme-sm text-foreground-muted">{words("nothing-to-open")}</p>;
  return (
    <ItemGroup separated>
      {lists.map(({ id, icon, path }) => (
        <Item key={id} className="flex-wrap">
          <ItemMedia variant="icon">
            <PageIcon name={icon} />
          </ItemMedia>
          <ItemContent className="min-w-40">
            <ItemTitle>{words(id)}</ItemTitle>
            {id === "orders" && <ItemDescription>{words("orders-hint")}</ItemDescription>}
          </ItemContent>
          <ItemActions>
            {id === "orders" && orders && (
              <span className="text-theme-sm">{formatNumber(orders.count, { locale })}</span>
            )}
            <Button asChild size="sm" variant="outline">
              <Link
                href={`${path}?f.ownerId=${encodeURIComponent(person.id)}`}
                aria-label={`${words("open")}: ${words(id)}`}
              >
                {words("open")}
              </Link>
            </Button>
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}
