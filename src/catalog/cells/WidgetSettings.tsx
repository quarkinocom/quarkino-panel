import * as React from "react";
import { sampleRenamedWidget, widgetConfigError, widgetConfigSchemas } from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { WidgetSettings } from "@/components/ui/widget-settings";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function WidgetSettingsCell({ state, t }: RenderArgs) {
  const [open, setOpen] = React.useState(false);
  const key = is(state, "invalid")
    ? "invalid"
    : is(state, "empty")
      ? "empty"
      : is(state, "error")
        ? "error"
        : "default";

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        {t("open")}
      </Button>
      <WidgetSettings
        open={open}
        onClose={() => setOpen(false)}
        serverTitle={sampleRenamedWidget.title}
        // A rename and an accent already stored, so the cell shows the dialog
        // as an operator who has used it sees it: the box holding their own
        // name with the server's behind it as the placeholder, and one swatch
        // already ticked. Read from the fixture rather than restated, so the
        // tile on `/catalog/DashboardGrid` and the dialog here cannot disagree
        // about what this operator called it.
        override={sampleRenamedWidget.override}
        schema={widgetConfigSchemas[key]}
        config={{ limit: 25 }}
        // A rejected save lands under the control that caused it, and the
        // backend that stops at the first bad value says so.
        errors={key === "error" ? widgetConfigError : undefined}
        stopsAtFirstError={key === "error"}
        onSave={() => setOpen(false)}
      />
    </>
  );
}

export const widgetSettingsCell: CatalogRenderer = (args) => <WidgetSettingsCell {...args} />;
