"use client";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { FactList, type FactListProps } from "@/components/ui/fact-list";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import {
  listCurrencies,
  listProductUnitMovements,
  listStockLocations,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import { BlockCard } from "@/lib/pages/block-card";
import { Cell } from "@/lib/pages/cells";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { isLive, variantName, type Piece, type StockLocation, type Units } from "./stock";
import { pieceState } from "./pieces";

/** Each live variant's ledger is on its own page. */
export function UnitLedgers({ record }: { record: Units }) {
  const { offered, reading, viewHref } = usePage();
  const { words } = reading;
  const live = record.units.filter(isLive);
  if (live.length === 0)
    return <p className="text-theme-sm text-foreground-muted">{words("no-units")}</p>;
  return (
    <ItemGroup separated>
      {live.map((unit) => {
        const name = variantName(unit, reading);
        return (
          <Item key={unit.id}>
            <ItemContent>
              <ItemTitle>
                <bdi>{name}</bdi>
              </ItemTitle>
            </ItemContent>
            {offered(listProductUnitMovements) && (
              <ItemActions>
                <Button asChild size="sm" variant="outline">
                  <Link href={viewHref("unit", { id: unit.id })}>
                    {words("ledger-of", { name })}
                    <ArrowUpRight aria-hidden className="size-4 rtl:-scale-x-100" />
                  </Link>
                </Button>
              </ItemActions>
            )}
          </Item>
        );
      })}
    </ItemGroup>
  );
}

/** What stands above the locations: where stock goes when nobody says. */
export function LocationsNote() {
  return <Note tone="info">{usePage().reading.words("locations-note")}</Note>;
}

/** Which location the list is of. The rows do not say, so it is found among the locations. */
export function StockAtNote() {
  const { offered, params, reading } = usePage();
  const { words } = reading;
  const { record } = useRecord<readonly StockLocation[]>(
    offered(listStockLocations)
      ? {
          operation: listStockLocations,
          query: () => ({ includeRetired: "true" }),
          pick: (answer: Answer<"listStockLocations">) => answer.locations,
        }
      : undefined,
  );
  const location = record?.find(({ id }) => id === params.id);
  return (
    <div className="flex flex-col gap-3">
      {location && (
        <p className="text-foreground font-medium">{words("at-named", { name: location.name })}</p>
      )}
      {location && !location.isDefault && location.retiredAt === null && (
        <Note tone="info">{words("stock-at-note")}</Note>
      )}
    </div>
  );
}

const AT = "views.item.tabs.piece.main.what-we-know-about-this-piece.rows";

/** What the shop knows of one piece. What it cost comes only to whoever may see costs. */
export function PieceFacts({ record }: { record: Piece }) {
  const { offered, reading, t } = usePage();
  const { locale, money, words } = reading;
  const tPages = useTranslations("pages");
  const { acquiredAt, acquisitionCostMinor: cost, acquisitionCurrencyCode: own } = record;
  const known = cost !== undefined && cost !== null;
  // Without a currency of its own the cost is in the instance's.
  const { record: base } = useRecord<string>(
    known && !own && offered(listCurrencies)
      ? {
          operation: listCurrencies,
          query: () => ({ pageSize: "100" }),
          pick: (answer: Answer<"listCurrencies">) =>
            answer.currencies.find(({ isDefault }) => isDefault)?.code,
        }
      : undefined,
  );
  const currency = own ?? base;
  const facts: Record<string, FactListProps["items"][number]["value"]> = {
    serial: <bdi className="font-mono">{record.serial}</bdi>,
    unit: record.productUnit?.code,
    state: <Cell kind="chip" value={pieceState(record, reading)} />,
    condition: record.condition,
    acquired: acquiredAt ? formatDate(acquiredAt, { locale }) : null,
    ...(known && currency ? { cost: <bdi>{money(cost, currency)}</bdi> } : {}),
    note: record.note,
  };
  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-4">
        <FactList
          items={Object.entries(facts).map(([id, value]) => ({
            id,
            label: t(`${AT}.${id}.label`),
            value,
            missingReason: tPages("not-set"),
          }))}
        />
        {known && currency && (
          <p className="text-theme-sm text-foreground-muted">{words("cost-note")}</p>
        )}
      </CardContent>
    </BlockCard>
  );
}
