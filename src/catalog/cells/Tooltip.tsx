import { Info, ShieldAlert, TriangleAlert } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger, type TooltipTone } from "@/components/ui/tooltip";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * A glyph per tone, and it is the tone's shape rather than its colour.
 *
 * The whole argument for the `tone` axis is that the fill is emphasis and the
 * words are the message; a glyph is the third thing, and it is the one a
 * colour-blind reader gets. Three different shapes, so the cell demonstrates
 * that a caller *can* say the same thing twice — which is what the entry asks
 * of anybody using this.
 */
const TONE_GLYPH: Record<TooltipTone, React.ReactNode> = {
  neutral: <Info className="size-4" aria-hidden />,
  warning: <TriangleAlert className="size-4" aria-hidden />,
  danger: <ShieldAlert className="size-4" aria-hidden />,
};

export const tooltipCell: CatalogRenderer = ({ state, variant, t }) => {
  const tone = (variant.tone ?? "neutral") as TooltipTone;
  const long = is(state, "long");

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="outline" size="sm">
          {t("hover-me")}
        </Button>
      </TooltipTrigger>
      <TooltipContent
        /**
         * The `long` cell is also the one that opens on an inline side, and
         * that is a second job for a reason.
         *
         * `side` is not a variant axis here and cannot be: the bubble portals
         * out of the cell, so four sides are four positions of the *same*
         * surface — identical text, identical paint — and the comparison
         * `overlay.variantBorne` runs would report four combinations of a
         * component that works. But a logical side that no cell ever asks for
         * is a claim the catalogue makes in prose and never draws. So one cell
         * asks for one, the reader can flip the direction switch above and
         * watch it change edges, and `catalogue.spec.ts` asserts that it does.
         */
        side={long ? "inline-end" : "block-start"}
        tone={tone}
        title={long ? t("tooltip-title") : undefined}
        icon={long ? TONE_GLYPH[tone] : undefined}
      >
        {long ? t("tooltip-guidance") : t("panel-body")}
      </TooltipContent>
    </Tooltip>
  );
};
