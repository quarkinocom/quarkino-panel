import * as React from "react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { SplitView } from "@/components/ui/split-view";

import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";
import { NumberValue } from "@/components/ui/number-value";

const IDENTIFIER = "quarkino-core-admin-entries-2f8c41a9-b73e-4d10-9c55-0ab2e6f7d381";

/**
 * A component, not an arrow: the divider has to move. A split whose fraction is
 * a constant is two boxes side by side, and the rule is that a cell
 * demonstrates the state it is labelled with rather than depicting it.
 *
 * **`layout` is forced, and that is the point of the prop.** A catalogue cell
 * is about 296px wide and the component's own container query turns a split
 * into a stack below 42rem — so left to `auto`, every cell here would be the
 * stacked shape under four headings and no gate would ever see a divider.
 * `FilterBar` reaches its mobile sheet the same way, and `minimal` is
 * where the stacked shape is drawn on purpose.
 *
 * **The panes scroll through `ScrollArea`**, which is the composition the entry
 * points at rather than a cell convenience: a bare `overflow-auto` is a region
 * that scrolls and cannot be focused, and axe named all four cells for it on
 * this entry's first run. `SplitView` does not impose scrolling on a pane it
 * did not fill.
 */
function SplitViewCell({ state, variant, t }: Pick<RenderArgs, "state" | "variant" | "t">) {
  const stacked = is(state, "minimal");
  const [size, setSize] = React.useState(0.45);

  const lines = is(state, "long") ? 12 : 3;

  return (
    <SplitView
      orientation={variant.orientation === "vertical" ? "vertical" : "horizontal"}
      layout={stacked ? "stacked" : "split"}
      names={{ start: t("split-records"), end: t("split-details") }}
      size={size}
      onSizeChange={setSize}
      className="border-border rounded-control h-40 overflow-hidden border"
      start={
        <ScrollArea className="h-full" label={t("split-records")}>
          <ul className="text-theme-xs text-foreground-muted p-2">
            {Array.from({ length: lines }, (_, index) => (
              <li key={index} className="truncate py-1">
                {t("split-records")} <NumberValue value={index + 1} />
              </li>
            ))}
          </ul>
        </ScrollArea>
      }
      end={
        <ScrollArea className="h-full" label={t("split-details")}>
          <div className="text-theme-xs text-foreground-muted p-2">
            {is(state, "overflow") ? (
              // One unbreakable identifier, wider than any pane this cell can
              // give it — so the pane scrolls rather than the page.
              <p dir="ltr" className="font-mono whitespace-nowrap">
                {IDENTIFIER}
              </p>
            ) : (
              <p>{t("split-details")}</p>
            )}
          </div>
        </ScrollArea>
      }
    />
  );
}

export const splitViewCell: CatalogRenderer = ({ state, variant, t }) => (
  <SplitViewCell state={state} variant={variant} t={t} />
);
