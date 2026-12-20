import { FormField } from "@/components/ui/form-field";
import { Slider, type SliderReadout } from "@/components/ui/slider";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * `preview` is on in every cell rather than being an axis of its own.
 *
 * It is off by default on the component and there is a reason it is not a
 * variant here: two grids identical until a pointer arrives is a defect
 * pointed the other way — a declared axis whose two headings draw the same
 * picture. The catalogue already has the mechanism for something that belongs
 * to the pointer, and it is the `hover` state: `LIVE_ONLY_STATES` labels the
 * cell *try it* on the page and the browser gate skips it, because a picture of
 * a hover is not a hover.
 *
 * So every cell can be hovered and the one named `hover` is the invitation.
 */
const VALUES = {
  default: { one: [40], two: [30, 70] },
  filled: { one: [72], two: [15, 85] },
  invalid: { one: [96], two: [4, 96] },
};

export const sliderCell: CatalogRenderer = ({ state, variant, t }) => {
  const two = variant.thumbs === "two";
  const readout: SliderReadout = variant.readout === "value" ? "value" : "none";
  const set = state === "filled" || state === "invalid" ? VALUES[state] : VALUES.default;
  const defaultValue = two ? set.two : set.one;

  return (
    // `min-w-0` on the row as well as a width here: a flex item does not shrink
    // below its content without it, and the readout is content.
    <div className="w-56 min-w-0">
      {is(state, "filled", "invalid") ? (
        <FormField label={t("amount")} {...asField(state, t)}>
          <Slider defaultValue={defaultValue} max={100} preview readout={readout} />
        </FormField>
      ) : (
        <Slider
          aria-label={t("amount")}
          defaultValue={defaultValue}
          max={100}
          preview
          readout={readout}
          disabled={is(state, "disabled")}
        />
      )}
    </div>
  );
};
