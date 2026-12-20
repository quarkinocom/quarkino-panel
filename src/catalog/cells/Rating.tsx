import { FormField } from "@/components/ui/form-field";
import { Rating } from "@/components/ui/rating";
import type { RatingShape } from "@/components/ui/rating-scale";
import { asField, is, type CatalogRenderer } from "../cell-kit";

export const ratingCell: CatalogRenderer = ({ state, variant, t }) => {
  const shape = (variant.shape ?? "star") as RatingShape;
  const scale = shape === "scale";

  /* `overflow` is more marks than the row has width, which is the only way a
     rating can overflow: its value is a bounded integer and cannot be long.
     Twenty of them at a 40px pitch is 800px in a ~296px cell, so the row takes
     four lines — the component coping by wrapping, which is one of the three
     ways `e2e/state-demonstration.ts` counts. Same demonstration under all
     three treatments, which the per-combination all-pairs rule needs. */
  const max = is(state, "overflow") ? 20 : scale ? 10 : 5;

  return (
    <FormField label={t("rating-label")} {...asField(state, t)}>
      <Rating
        shape={shape}
        max={max}
        // Nothing given is the honest default for a rating. `read-only` carries
        // a score as well, so the two are told apart by the lock and the note
        // `FormField` draws rather than by being the same cell twice — which is
        // the defect found in three field entries.
        defaultValue={is(state, "filled", "read-only") ? (scale ? 8 : 4) : undefined}
        disabled={is(state, "disabled")}
        size={(variant.size ?? "md") as "md" | "sm"}
        readout={variant.readout === "value"}
        // Only where the ends of the scale need saying. A star row is read by
        // counting it; "how likely are you" is not.
        lowLabel={scale ? t("rating-low") : undefined}
        highLabel={scale ? t("rating-high") : undefined}
      />
    </FormField>
  );
};
