"use client";
import { Archive } from "lucide-react";
import * as React from "react";

import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { formatDate } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";

import { isLive, variantName, type Units } from "./stock";

/** The variants nobody is offered any more, and the stock each was left with. */
export function RetiredUnits({ record }: { record: Units }) {
  const { reading } = usePage();
  const { locale, words } = reading;
  const retired = record.units.filter((unit) => !isLive(unit));
  if (retired.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("nothing-retired")}</p>;
  }
  return (
    <ItemGroup separated>
      {retired.map((unit) => (
        <Item key={unit.id}>
          <ItemMedia variant="icon">
            <Archive aria-hidden />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>
              <bdi>{variantName(unit, reading)}</bdi>
            </ItemTitle>
            <ItemDescription>
              {words("retired-on", {
                day: formatDate(unit.retiredAt!, { locale }),
                count: unit.quantity,
              })}
            </ItemDescription>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  );
}
