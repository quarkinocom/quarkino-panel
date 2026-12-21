import { BlockGrid, BlockGridItem, type BlockSpan } from "@/components/ui/block-grid";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { is, type CatalogRenderer } from "../cell-kit";

const ARRANGEMENTS: Record<string, readonly BlockSpan[]> = {
  "eight-four": [8, 4],
  "six-six": [6, 6],
  "four-four-four": [4, 4, 4],
};

/**
 * Blocks are cards with a few words in them: the grid is what is being shown,
 * and `long` is the block whose content is wider than its span, which is the
 * case `min-w-0` exists for.
 */
export const blockGridCell: CatalogRenderer = ({ state, variant, t }) => {
  const spans: readonly BlockSpan[] = is(state, "minimal")
    ? [12]
    : (ARRANGEMENTS[variant.arrangement ?? ""] ?? ARRANGEMENTS["eight-four"] ?? []);

  return (
    <BlockGrid>
      {spans.map((span, index) => (
        <BlockGridItem key={index} span={span}>
          <Card>
            <CardHeader>
              <CardTitle>{t("block-title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-foreground-muted text-sm break-words">
                {is(state, "long") ? t("block-long") : t("block-body")}
              </p>
            </CardContent>
          </Card>
        </BlockGridItem>
      ))}
    </BlockGrid>
  );
};
