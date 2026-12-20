import { FigureStack } from "@/components/ui/figure-stack";
import { MissingValue } from "@/components/ui/missing-value";
import { NumberValue } from "@/components/ui/number-value";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Five states, and `zero` beside `empty` is the pair worth looking at.
 *
 * A figure of **0** and a figure that is **not there** are different facts
 * about a record — nothing was charged, against nobody recorded whether
 * anything was — and a cell that drew them the same would make a working
 * system look broken. `component-standards` says so in general; this is the
 * one place in this family where both readings are on screen side by side.
 *
 * `overflow` is a **label** too long for the cell and `long` is a third figure,
 * which is the component's own rule made visible from both ends: the label
 * loses every fight for width and the figure loses none, because a clipped
 * label is still recognisable and a clipped figure is a wrong figure.
 *
 * The overflowing label is a translated one rather than a machine identifier,
 * and that is deliberate. A `label` is panel copy — it takes the panel's
 * direction, so it truncates at the reader's end. An identifier would need
 * `dir="auto"` to lose the right half of itself, which is `CopyableValue`'s
 * business and is demonstrated there.
 */
export const figureStackCell: CatalogRenderer = ({ state, t }) => {
  const zero = is(state, "zero");
  const empty = is(state, "empty");
  const long = is(state, "long");
  const overflow = is(state, "overflow");

  const figures = [
    {
      label: overflow ? t("long-label") : t("figure-net"),
      value: empty ? (
        <MissingValue reason={t("missing-reason")} />
      ) : (
        <NumberValue value={zero ? 0 : 1240} currency="USD" compact={false} />
      ),
    },
    {
      label: t("figure-tax"),
      value: <NumberValue value={zero ? 0 : 186} currency="USD" compact={false} />,
    },
    // The third only where the state is about having more of them. Two is the
    // ordinary case in every screen this came from; three is the ceiling.
    ...(long
      ? [
          {
            label: t("figure-paid"),
            value: <NumberValue value={1054} currency="USD" compact={false} />,
          },
        ]
      : []),
  ];

  return (
    // The box a column would have given it — see `RecordIdentity`'s cell for
    // why a cell with no width cannot demonstrate an overflow.
    <div className="w-56 max-w-full">
      <FigureStack figures={figures} />
    </div>
  );
};
