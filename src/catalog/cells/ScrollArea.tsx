import { ScrollArea } from "@/components/ui/scroll-area";
import { is, type CatalogRenderer } from "../cell-kit";

export const scrollAreaCell: CatalogRenderer = ({ state, variant, t }) => (
  <ScrollArea
    orientation={(variant.orientation ?? "vertical") as "vertical"}
    type={(variant.type ?? "auto") as "auto"}
    edges={variant.edges === "ruled"}
    // No border of its own, deliberately: the component's own doc says the
    // treatment is off by default because most regions are a list in a box
    // that already has one — and a cell with that box cannot show the axis at
    // all. Measured before this was changed: `plain` and `ruled` both read
    // 1px top and bottom, because the box was drawing all four sides.
    className="rounded-control h-32 w-full"
    label={t("overview")}
  >
    <div className="p-3">
      {/* `long` used to render the same twenty lines as `default`, so the one
          state that is about a thumb too small to grab looked identical to the
          state it exists to be contrasted with. */}
      {Array.from({ length: is(state, "long") ? 200 : 20 }, (_, i) => (
        <p key={i} className="text-theme-sm text-foreground-muted py-1 whitespace-nowrap">
          {t("panel-body")}
        </p>
      ))}
    </div>
  </ScrollArea>
);
