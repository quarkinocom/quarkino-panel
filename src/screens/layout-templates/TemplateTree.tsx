"use client";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { formatList, formatNumber } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import type { Template } from "./layout-templates";

/** A row's column widths out of twelve, `8-4`, in the reader's own digits. */
export const shapeOf = (shape: string, locale: string) =>
  shape
    .split("-")
    .map((width) => (/^\d+$/.test(width) ? formatNumber(Number(width), { locale }) : width))
    .join("-");

/** The rows of a template, and in each column the blocks it starts with. */
export function TemplateTree({ record }: { record: Template }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const rows = [...record.rows].sort((a, b) => a.sortOrder - b.sortOrder);
  if (rows.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-rows")}</p>;
  }
  return (
    <BlockCard>
      <CardContent>
        <ItemGroup separated aria-label={words("rows-label", { name: record.name })}>
          {rows.map((row, index) => (
            <Item key={row.id} className="flex-wrap">
              <ItemContent>
                <ItemTitle>
                  <bdi>
                    {words("row-title", { n: index + 1, shape: shapeOf(row.shape, locale) })}
                  </bdi>
                </ItemTitle>
                {[...row.columns]
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((column, at) => (
                    <ItemDescription key={column.id}>
                      {words("column-line", {
                        n: at + 1,
                        blocks:
                          column.blocks.length === 0
                            ? words("empty-column")
                            : formatList(
                                [...column.blocks]
                                  .sort((a, b) => a.sortOrder - b.sortOrder)
                                  .map(({ blockTypeId, data }) =>
                                    data && Object.keys(data).length > 0
                                      ? words("with-data", { name: blockTypeId })
                                      : blockTypeId,
                                  ),
                                { locale },
                              ),
                      })}
                    </ItemDescription>
                  ))}
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </BlockCard>
  );
}
