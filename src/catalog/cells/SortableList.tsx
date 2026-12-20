import * as React from "react";

import { SortableList } from "@/components/ui/sortable-list";
import { sampleOrder } from "@/catalog/fixtures";

import { is, nth, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * A component rather than an arrow, because the cell has to **hold** the order.
 *
 * A sortable list whose order is a constant is a stack of rows: the buttons do
 * nothing, the announcement never fires, and the rule — a cell must
 * demonstrate the state it is labelled with — is satisfied by a picture of the
 * thing rather than by the thing.
 */
function SortableListCell({ state, variant }: Pick<RenderArgs, "state" | "variant">) {
  const count = is(state, "long") ? 8 : is(state, "minimal") ? 1 : 3;
  const [order, setOrder] = React.useState(() =>
    sampleOrder.slice(0, count).map((_, index) => String(index)),
  );

  return (
    <SortableList
      items={order.map((id) => {
        const name = nth(sampleOrder, Number(id));
        return { id, name, content: <span className="truncate text-sm">{name}</span> };
      })}
      onReorder={setOrder}
      layout={variant.layout === "grid" ? "grid" : "list"}
      grab={variant.grab === "item" ? "item" : "grip"}
      readOnly={is(state, "read-only")}
    />
  );
}

export const sortableListCell: CatalogRenderer = ({ state, variant }) => (
  <SortableListCell state={state} variant={variant} />
);
