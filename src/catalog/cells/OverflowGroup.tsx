import { OverflowGroup } from "@/components/ui/overflow-group";
import type { OverflowGroupItem } from "@/components/ui/overflow-group";
import { sampleTags, sampleTeam } from "@/catalog/fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * The `overflow` cell is the one the entry declares an overlay for, and the
 * reason is this: the rest of the list is inside a panel nothing on this page
 * opens, so a cell that only drew "+3" would be showing a count and proving
 * nothing about what is behind it. The gate presses it.
 *
 * `default` is two items — under the cap, so no trigger exists — and `empty` is
 * the stated absence. Three cells, three different shapes.
 */
export const overflowGroupCell: CatalogRenderer = ({ state, variant, t }) => {
  const item = (variant.item ?? "tag") as OverflowGroupItem;
  const source = item === "avatar" ? sampleTeam : sampleTags;

  return (
    <div className="w-56 max-w-full">
      <OverflowGroup
        item={item}
        items={is(state, "empty") ? [] : is(state, "overflow") ? source : source.slice(0, 2)}
        absent={t("missing-reason")}
      />
    </div>
  );
};
