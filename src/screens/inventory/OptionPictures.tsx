"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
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
  listProductOptionImages,
  setProductOptionImages,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { optionsOf, type OptionPictures as Pictured, type Units } from "./stock";

/** Every value a variant has, and any other that was given pictures. */
export function valuesOf(units: Units["units"], pictured: readonly Pictured[]): Pictured[] {
  const all = [...pictured];
  for (const unit of units) {
    for (const [option, value] of Object.entries(optionsOf(unit))) {
      if (!all.some((one) => one.option === option && one.value === value))
        all.push({ option, value, images: [] });
    }
  }
  return all;
}

export function OptionPictures({ record: { units } }: { record: Units }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<readonly Pictured[]>({
    operation: listProductOptionImages,
    pick: (answer: Answer<"listProductOptionImages">) => answer.optionImages,
  });
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={4} />
    );
  }
  const values = valuesOf(units, record);
  if (values.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-options")}</p>;
  }
  return (
    <ItemGroup separated>
      {values.map((one) => {
        const name = words("option-value", { option: one.option, value: one.value });
        return (
          <Item key={`${one.option} ${one.value}`} className="flex-wrap">
            <ItemContent>
              <ItemTitle>
                <bdi>{name}</bdi>
              </ItemTitle>
              <ItemDescription>
                {one.images.length > 0
                  ? words("pictures", { count: one.images.length })
                  : words("no-pictures")}
              </ItemDescription>
            </ItemContent>
            {offered(setProductOptionImages) && (
              <ItemActions>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={words("edit-pictures-of", { name })}
                  onClick={() => tools.open("optionImages", one, name)}
                >
                  {words("edit-pictures")}
                </Button>
              </ItemActions>
            )}
          </Item>
        );
      })}
    </ItemGroup>
  );
}
