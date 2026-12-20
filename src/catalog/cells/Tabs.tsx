import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { is, nth, type CatalogRenderer } from "../cell-kit";

export const tabsCell: CatalogRenderer = ({ state, variant, t }) => {
  const many = is(state, "long");
  const keys = many
    ? // Hyphenated, because Radix builds `aria-controls` out of the value
      // and a space in an id is an invalid ARIA reference — which the
      // accessibility sweep reported against Tabs and which was the
      // catalogue's fixture rather than the component.
      Array.from({ length: 9 }, (_, i) => `tab-${i + 1}`)
    : [t("overview"), t("activity")];
  // The first tab opens selected, and its panel is the one the cell draws.
  const opened = nth(keys, 0);
  return (
    <Tabs
      defaultValue={opened}
      orientation={(variant.orientation ?? "horizontal") as "horizontal"}
      className={variant.orientation === "vertical" ? "flex gap-4" : undefined}
    >
      <TabsList
        variant={(variant.variant ?? "line") as "line"}
        orientation={(variant.orientation ?? "horizontal") as "horizontal"}
      >
        {keys.map((key) => (
          <TabsTrigger key={key} value={key} disabled={is(state, "disabled")}>
            {key}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={opened}>
        <p className="text-theme-sm text-foreground-muted">{t("panel-body")}</p>
      </TabsContent>
    </Tabs>
  );
};
