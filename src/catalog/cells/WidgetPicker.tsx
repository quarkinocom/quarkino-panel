import * as React from "react";
import { sampleWidgetCatalogue } from "@/catalog/fixtures";
import { WidgetPicker } from "@/components/ui/widget-picker";
import type { WidgetCatalogEntry } from "@/lib/dashboard/types";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function WidgetPickerCell({ state }: RenderArgs) {
  const entries = sampleWidgetCatalogue as unknown as WidgetCatalogEntry[];
  const [added, setAdded] = React.useState<string[]>(["open-cases"]);

  // `partial` is the cap reached: the warning and the disabled Add are the
  // state, and a cap of one is the cheapest way to put a cell at it without
  // forty fixtures.
  const full = is(state, "partial");

  return (
    <WidgetPicker
      entries={is(state, "empty") ? [] : entries}
      added={full ? ["open-cases"] : added}
      max={full ? 1 : undefined}
      loading={is(state, "loading")}
      error={is(state, "error")}
      onRetry={() => {}}
      // `open-cases` is the configurable one, so removing it is the branch that
      // confirms; the others remove outright.
      hasSettings={(key) => key === "open-cases"}
      onAdd={(entry) => setAdded((keys) => [...keys, entry.key])}
      onRemove={(key) => setAdded((keys) => keys.filter((k) => k !== key))}
      className="w-full"
    />
  );
}

export const widgetPickerCell: CatalogRenderer = (args) => <WidgetPickerCell {...args} />;
