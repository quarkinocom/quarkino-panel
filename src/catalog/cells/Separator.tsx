import { Separator } from "@/components/ui/separator";
import type { SeparatorAlign, SeparatorVariant } from "@/components/ui/separator-parts";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Three states, and the two that are not `default` are the ones this component
 * gets wrong when nobody looks: a rule with nothing named in it, and a rule
 * whose label is longer than the box it divides.
 *
 * `reveal` is deliberately not shown. It draws the rule in once when it
 * appears, and a catalogue grid mounts once — the entrance is over before
 * anybody has scrolled to the cell, so a cell claiming to show it would be
 * showing a plain rule. The prop says so itself.
 */
export const separatorCell: CatalogRenderer = ({ state, variant, t }) => {
  const orientation = variant.orientation === "vertical" ? "vertical" : "horizontal";
  const shape = {
    orientation,
    variant: (variant.variant ?? "solid") as SeparatorVariant,
    align: (variant.align ?? "center") as SeparatorAlign,
  } as const;

  // `minimal` is the bare rule — no children at all, which is the branch that
  // renders the Radix root directly rather than the labelled wrapper.
  const label = is(state, "minimal") ? null : is(state, "long") ? t("long-label") : t("activity");

  if (orientation === "vertical") {
    return (
      <div className="text-theme-sm text-foreground-muted flex h-32 items-stretch gap-3">
        <span className="self-center">{t("overview")}</span>
        <Separator {...shape}>{label}</Separator>
        <span className="self-center">{t("status")}</span>
      </div>
    );
  }

  return (
    <div className="text-theme-sm text-foreground-muted w-full space-y-3">
      <p>{t("overview")}</p>
      <Separator {...shape}>{label}</Separator>
      <p>{t("panel-body")}</p>
    </div>
  );
};
