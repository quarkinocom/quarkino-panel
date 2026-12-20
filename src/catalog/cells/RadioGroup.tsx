import { Badge } from "@/components/ui/badge";
import { FormField } from "@/components/ui/form-field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { asField, is, options, type CatalogRenderer } from "../cell-kit";

/** Tokens, never hexes — a swatch that does not re-theme is a swatch that lies. */
const SWATCH_TOKENS = ["--color-primary", "--color-info", "--color-success", "--color-warning"];

export const radioGroupCell: CatalogRenderer = ({ state, variant, t }) => {
  const appearance = (variant.appearance ?? "box") as "box" | "card" | "swatch";
  const card = appearance === "card";
  const shown = is(state, "overflow")
    ? [{ value: "a", label: t("long-option") }, ...options.slice(1)]
    : options;

  return (
    <FormField label={t("choose")} {...asField(state, t)}>
      <RadioGroup
        // Nothing chosen is the honest default for a group; `filled` is the
        // one that has a choice in it.
        defaultValue={is(state, "filled", "read-only") ? "a" : undefined}
        orientation={(variant.orientation ?? "horizontal") as "horizontal"}
        disabled={is(state, "disabled")}
      >
        {shown.map((option, index) =>
          appearance === "swatch" ? (
            // Labelled here, and label-less where `WidgetSettings` uses it.
            // Both are real: a swatch carries no text of its own, so a caller
            // either gives it a visible label — which then names it — or owes
            // it an `aria-label`, and a control with neither is unnamed.
            //
            // The cell shows the labelled shape because it is the one that can
            // demonstrate every state this entry declares. `overflow` in a
            // radio group is an option's label outrunning its box, and the
            // gate said so on this axis' first run: without a label the
            // `overflow` cell rendered exactly what `default` rendered, in two
            // of six combinations — the same shape, caught by the rule written
            // for it. The colours are tokens, because a hex in a cell is a hex
            // that never re-themes.
            <label
              key={option.value}
              className="text-foreground-muted flex items-center gap-2 text-sm"
            >
              <RadioGroupItem
                value={option.value}
                appearance="swatch"
                style={{ backgroundColor: `var(${SWATCH_TOKENS[index % SWATCH_TOKENS.length]})` }}
              />
              {option.label}
            </label>
          ) : card ? (
            <RadioGroupItem key={option.value} value={option.value} appearance="card">
              <span className="text-theme-sm text-foreground flex flex-wrap items-center gap-2 font-medium">
                {option.label}
                {/* Drawn, never a control. The card is the radio, so a button
                    in here would be a button inside a button — which is what
                    the source this came from does, and what `whenNotToUse`
                    refuses. */}
                {index === 1 && <Badge tone="info">{t("option-badge")}</Badge>}
              </span>
              {/* `foreground-muted`, not `foreground-subtle`, and the gate is
                  what settled it: a selected card paints `bg-primary-subtle`,
                  and the third text step on that is **4.46:1** — under AA by
                  four hundredths, in light only, and only on the one card that
                  is chosen. The second step clears it at 7.4:1 on both
                  surfaces. */}
              <span className="text-theme-xs text-foreground-muted mt-1 block">
                {t("panel-body")}
              </span>
            </RadioGroupItem>
          ) : (
            <label
              key={option.value}
              className="text-foreground-muted flex items-center gap-2 text-sm"
            >
              <RadioGroupItem value={option.value} />
              {option.label}
            </label>
          ),
        )}
      </RadioGroup>
    </FormField>
  );
};
