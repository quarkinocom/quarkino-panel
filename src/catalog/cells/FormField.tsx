import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { is, type CatalogRenderer } from "../cell-kit";

export const formFieldCell: CatalogRenderer = ({ state, variant, t }) => {
  const horizontal = variant.orientation === "horizontal";

  return (
    <FormField
      // Overflow is FormField's own state, not the control's: the label, the
      // description and the message are the three pieces of text it owns, and
      // a long one has to wrap rather than push the control sideways. Beside
      // the control it is the harder case — the text column is narrower by the
      // width of the control and the gap, so this is where a missing `min-w-0`
      // shows up.
      label={is(state, "overflow") ? t("long-label") : t("email")}
      // The long *description*, not only the long label, and the gate is what
      // asked for it. A preview frame is `min-h-24`, so a horizontal field —
      // whose whole content is two lines of text beside a 20px box — sits at
      // that floor in every state, and a label that merely wrapped to three
      // lines still never reached it. The cell looked convincing and
      // demonstrated nothing, which is the exact shape of that defect.
      //
      // It is also the truer state: what this component owns is three pieces
      // of text, and beside a control they share a column narrower than the
      // field.
      description={
        is(state, "overflow") ? t("long-help") : is(state, "default") ? t("field-help") : undefined
      }
      // Demonstrated on both orientations, because horizontal is the harder
      // one: the status shares a text column already narrowed by the control
      // and the gap, which is where the `min-w-0` on the label earns itself.
      status={variant.status === "shown" ? <Badge size="sm">{t("active")}</Badge> : undefined}
      error={is(state, "invalid") ? t("field-error") : undefined}
      required={is(state, "required")}
      disabled={is(state, "disabled")}
      orientation={horizontal ? "horizontal" : "vertical"}
    >
      {/* The control changes with the axis, because the axis is *about* the
          control: `horizontal` exists for a mark rather than a box, and
          demonstrating it around a full-width input would show the one
          arrangement the prop's own documentation refuses. */}
      {horizontal ? <Checkbox /> : <Input type="email" placeholder="info@example.com" />}
    </FormField>
  );
};
