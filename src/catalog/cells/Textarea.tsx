import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * A limit the `overflow` text sits inside the last tenth of, so the count is
 * drawn in its warning tone and the remainder is in the live region.
 */
const LIMIT = 420;

export const textareaCell: CatalogRenderer = ({ state, variant, t }) => (
  <FormField label={t("notes")} {...asField(state, t)}>
    <Textarea
      defaultValue={
        is(state, "filled", "read-only")
          ? "A short note."
          : is(state, "overflow")
            ? "word ".repeat(80)
            : undefined
      }
      placeholder={t("placeholder")}
      disabled={is(state, "disabled")}
      autoGrow={variant.grow === "auto"}
      // Three rows to six, so `overflow` reaches the ceiling inside a cell.
      rows={variant.grow === "auto" ? 3 : undefined}
      maxRows={6}
      showCount={variant.count === "shown"}
      maxLength={variant.count === "shown" ? LIMIT : undefined}
      // Deliberately *not* passed: the `FormField` above already knows, and a
      // control that reads the state it is wrapped in is the whole of the
      // mechanism. The cell that sets its control's `readOnly` and not its
      // field's is the one that drew a read-only box under an editable label.
    />
  </FormField>
);
