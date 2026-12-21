"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import { ActionMenu } from "@/lib/pages/actions";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { blocksOf as partsOf } from "@/lib/pages/schema";

import { firstWords, rowName, shapeName, shownChips } from "./layout";
import { useLayout } from "./useLayout";

/** What can be done to a block, as the config draws it. */
function useBlockActions() {
  const { config } = usePage();
  const part = partsOf(config.views.layout!).find(({ id }) => id === "blocks");
  return part?.type === "table" ? part.rowActions : undefined;
}

/** The page's blocks where they stand: under their row, column by column. */
export function LayoutBlocks() {
  const { reading } = usePage();
  const { words } = reading;
  const actions = useBlockActions();
  const { rows, columns, blocks, typeOf, nameOf, ready, error, refetch } = useLayout();

  if (!ready) {
    return error ? <ReadFailure error={error} onRetry={refetch} /> : <SkeletonText lines={6} />;
  }
  if (blocks.length === 0) return <EmptyState title={words("no-blocks")} action={null} />;

  return (
    <div className="flex flex-col gap-4">
      {rows.map((row) => (
        <Card key={row.id}>
          <CardHeader>
            <CardTitle>
              {words("row-of", {
                place: rowName(row, reading),
                shape: shapeName(row.shape, reading),
              })}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {columns
              .filter((column) => column.row.id === row.id)
              .map((column) => {
                const own = blocks.filter((placed) => placed.column.id === column.id);
                return (
                  <div key={column.id} className="flex flex-col gap-2">
                    <p className="text-theme-xs text-foreground-muted font-medium">
                      {words("column", { number: column.number })}
                    </p>
                    {own.length === 0 ? (
                      <p className="text-theme-sm text-foreground-subtle">
                        {words("empty-column")}
                      </p>
                    ) : (
                      <ItemGroup separated>
                        {own.map((placed) => {
                          const said = firstWords(placed.block);
                          return (
                            <Item key={placed.id} className="flex-wrap">
                              <ItemContent className="min-w-40">
                                <ItemTitle>{typeOf(placed.block)}</ItemTitle>
                                {said && (
                                  <ItemDescription>
                                    <span dir="auto">{said}</span>
                                  </ItemDescription>
                                )}
                              </ItemContent>
                              <ItemActions>
                                <Chips chips={shownChips(placed.block, reading)} />
                                <ActionMenu
                                  actions={actions}
                                  subject={{ record: placed, name: nameOf(placed.block) }}
                                />
                              </ItemActions>
                            </Item>
                          );
                        })}
                      </ItemGroup>
                    )}
                  </div>
                );
              })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
