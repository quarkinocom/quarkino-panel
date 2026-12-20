import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { gridGlyph, is, listGlyph, severityGlyph, type CatalogRenderer } from "../cell-kit";

export const toggleGroupCell: CatalogRenderer = ({ state, variant, t }) => {
  const emphasis = (variant.emphasis ?? "tint") as "tint";
  const size = (variant.size ?? "md") as "md";
  const shared = {
    variant: (variant.variant ?? "plain") as "plain" | "segmented" | "pill",
    size,
    emphasis,
    disabled: is(state, "disabled"),
  };

  // Two examples, because the variants are not interchangeable in use and a
  // cell showing the wrong one teaches the wrong thing. `segmented` is a
  // switch between mutually exclusive views, so it is `type="single"` and
  // one item is always on. The other two are a filter someone holds down,
  // so they are `type="multiple"` and none has to be.
  if (shared.variant === "segmented") {
    return (
      <ToggleGroup type="single" {...shared} slide defaultValue="grid" aria-label={t("view")}>
        <ToggleGroupItem value="grid" icon={gridGlyph}>
          {t("grid")}
        </ToggleGroupItem>
        <ToggleGroupItem value="list" icon={listGlyph}>
          {t("list")}
        </ToggleGroupItem>
      </ToggleGroup>
    );
  }

  // Severity, not a reaction bar. The three tones are the point of the cell
  // and an admin panel already has a three-way tinted choice: which levels of
  // a log an operator wants to see. Picking a domain-free example here is the
  // same rule that keeps `StatusChip`'s tones named `success` and not
  // `fulfilled`.
  return (
    <ToggleGroup
      type="multiple"
      {...shared}
      defaultValue={is(state, "active") ? ["warning"] : []}
      aria-label={t("severity")}
    >
      <ToggleGroupItem value="info" tone="info" icon={severityGlyph} revealLabel>
        {t("severity-info")}
      </ToggleGroupItem>
      <ToggleGroupItem value="warning" tone="warning" icon={severityGlyph} revealLabel>
        {t("severity-warning")}
      </ToggleGroupItem>
      <ToggleGroupItem value="danger" tone="danger" icon={severityGlyph} revealLabel>
        {t("severity-danger")}
      </ToggleGroupItem>
    </ToggleGroup>
  );
};
