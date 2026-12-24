"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  addOrderLine,
  correctOrderAddress,
  getOrder,
  getOrderEditPolicy,
  removeOrderLine,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource, Words } from "@/lib/pages/binding";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { addressLine, amount, customerName, orderTitle, type Order } from "./orders";
import { ProductLink } from "./ProductLink";

const ORDER: RecordSource<Order> = {
  operation: getOrder,
  pick: ({ order }: Answer<"getOrder">) => order,
};
const POLICY: RecordSource<Answer<"getOrderEditPolicy">> = { operation: getOrderEditPolicy };

const REASONS: Readonly<Record<string, string>> = {
  "order_close.edit_closed": "edit_closed",
  "order_desk.edit_draft": "edit_draft",
  "order_desk.edit_terminal": "edit_terminal",
  "order_desk.edit_invoiced": "edit_invoiced",
  "order_desk.edit_state_unknown": "edit_state_unknown",
  "order_desk.edit_lines_frozen": "gone",
  "order_desk.edit_address_frozen": "gone",
};
/** What the server means where it names no reason of its own. */
export const FROZEN_ADDRESS = "order_desk.edit_address_frozen";
const FROZEN_LINES = "order_desk.edit_lines_frozen";

export const because = (key: string | null | undefined, words: Words) =>
  words(`frozen.${(key && REASONS[key]) || "other"}`);

/** What the server still lets change of a placed order, and why the rest is frozen. */
export function EditOrder() {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const asked = useRecord(ORDER);
  const rules = useRecord(POLICY);
  const order = asked.record;

  const failed =
    asked.data === undefined && asked.error
      ? asked
      : rules.data === undefined && rules.error
        ? rules
        : undefined;
  if (failed?.error) {
    return <ReadFailure error={failed.error} onRetry={() => void failed.refetch()} />;
  }
  if (!order || !rules.record) return <SkeletonText lines={6} />;

  const { policy, settlement } = rules.record;
  const mayAddress = policy.mayEditAddress;
  const whyNot = policy.refusedBecause ?? policy.amountChangesRefusedBecause;
  const mayLines = policy.mayEditLines && !whyNot;
  const money = (minor: number) => amount(minor, order.currency, reading);
  const may = (allowed: boolean) => (
    <Chips
      chips={[
        allowed
          ? { label: words("allowed"), tone: "success" }
          : { label: words("not-allowed"), tone: "neutral" },
      ]}
    />
  );
  const ship = addressLine(order.shipTo, reading);

  return (
    <PageColumns
      main={
        <>
          <Card>
            <CardHeader className="flex-wrap items-center justify-between">
              <CardTitle>{words("may-address")}</CardTitle>
              {mayAddress && offered(correctOrderAddress) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => tools.open("address", order, order.orderNumber)}
                >
                  {words("correct-address")}
                </Button>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {ship ? (
                <p className="text-theme-sm text-foreground leading-prose">
                  <bdi>{customerName(order)}</bdi>
                  <br />
                  <bdi>{ship}</bdi>
                </p>
              ) : (
                <p className="text-theme-sm text-foreground-muted">{words("no-address")}</p>
              )}
              {!mayAddress && (
                <Note tone="info">{because(policy.refusedBecause ?? FROZEN_ADDRESS, words)}</Note>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-wrap items-center justify-between">
              <CardTitle>{words("lines-title")}</CardTitle>
              {mayLines && offered(addOrderLine) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => tools.open("addLine", order, order.orderNumber)}
                >
                  {words("add-line")}
                </Button>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {!mayLines && <Note tone="info">{because(whyNot ?? FROZEN_LINES, words)}</Note>}
              {order.lines.length === 0 && (
                <p className="text-theme-sm text-foreground-muted">{words("no-lines")}</p>
              )}
              <ItemGroup separated>
                {order.lines.map((line) => (
                  <Item key={line.id} className="flex-wrap">
                    <ItemContent className="min-w-40">
                      <ItemTitle>
                        <ProductLink line={line}>
                          <bdi>{line.title}</bdi>
                        </ProductLink>
                      </ItemTitle>
                      <ItemDescription>
                        {words("quantity-price", {
                          count: line.quantity ?? 1,
                          price: money(line.overriddenUnitPriceCents ?? line.unitPriceCents) ?? "",
                        })}
                      </ItemDescription>
                    </ItemContent>
                    {mayLines && offered(removeOrderLine) && (
                      <ItemActions>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={words("drop", { name: line.title })}
                          onClick={() => tools.open("removeLine", line, line.title)}
                        >
                          {words("remove")}
                        </Button>
                      </ItemActions>
                    )}
                  </Item>
                ))}
              </ItemGroup>
            </CardContent>
          </Card>
        </>
      }
      side={
        <>
          <Card>
            <CardHeader>
              <CardTitle>{words("may-title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <FactList
                items={[
                  {
                    id: "order",
                    label: orderTitle(order, reading),
                    value: <bdi>{customerName(order)}</bdi>,
                    missingReason: words("no-email"),
                  },
                  {
                    id: "address",
                    label: words("may-address"),
                    value: may(mayAddress),
                    missingReason: words("not-allowed"),
                  },
                  {
                    id: "lines",
                    label: words("may-lines"),
                    value: may(mayLines),
                    missingReason: words("not-allowed"),
                  },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{words("settlement")}</CardTitle>
            </CardHeader>
            <CardContent>
              <FactList
                items={[
                  {
                    id: "owed",
                    label: words("owed"),
                    value: money(settlement.owedCents),
                    missingReason: words("not-allowed"),
                  },
                  {
                    id: "refundable",
                    label: words("refundable"),
                    value: money(settlement.refundableCents),
                    missingReason: words("not-allowed"),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </>
      }
    />
  );
}
