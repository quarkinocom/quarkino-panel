"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { listMembershipPlanCategories } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Category = Answer<"listMembershipPlanCategories">["categories"][number];

/** A customer holds one active membership per category, so each is drawn with its key. */
export function Categories() {
  const { offered, reading, tools, config } = usePage();
  const { record, error, refetch } = useRecord<readonly Category[]>({
    operation: listMembershipPlanCategories,
    pick: (answer: Answer<"listMembershipPlanCategories">) => answer.categories,
  });
  const mayDelete = offered(config.dialogs.deleteCategory!.confirm.operation);

  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={4} />
    );
  }
  if (record.length === 0)
    return <EmptyState title={reading.words("no-categories")} action={null} />;
  return (
    <Card>
      <CardContent>
        <ItemGroup separated aria-label={reading.words("categories")}>
          {record.map((category) => (
            <Item key={category.id}>
              <ItemContent>
                <ItemTitle>
                  <span dir="auto">{category.name}</span>
                </ItemTitle>
                <ItemDescription>
                  <Cell kind="code" value={category.key} />
                </ItemDescription>
              </ItemContent>
              {mayDelete && (
                <ItemActions>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-haspopup="dialog"
                    onClick={() => tools.open("deleteCategory", category, category.name)}
                  >
                    {reading.words("delete-category")}
                  </Button>
                </ItemActions>
              )}
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}
