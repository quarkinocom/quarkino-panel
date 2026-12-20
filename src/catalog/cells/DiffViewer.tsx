import { sampleTextChange } from "@/catalog/fixtures";
import { DiffViewer } from "@/components/ui/diff-viewer";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * A value long enough that neither pane can hold it.
 *
 * Built rather than stored: what `overflow` is about here is a *length* the
 * two columns cannot show side by side, and a fixture short enough to read in
 * a file is short enough to fit.
 */
const LONG_VALUE = Array.from(
  { length: 12 },
  (_, index) => `line ${index + 1}: a value long enough that the pane has to decide what to do`,
).join(" ");

function DiffViewerCell({ state, variant, t }: RenderArgs) {
  const kind = variant.kind ?? "scalar";
  const change = {
    scalar: { before: "draft", after: "published", recorded: true, truncated: false },
    structured: {
      before: '{"visible":false,"weight":10}',
      after: '{"visible":true,"weight":10,"pinned":true}',
      recorded: true,
      truncated: false,
    },
    /**
     * `truncated` is **false** here, and that is the whole of a defect
     * found earlier: this kind shipped it `true`, so under `kind: text` the `default`
     * cell was already a truncated record and `partial` — whose only claim is
     * `truncated: true` — drew exactly what `default` drew.
     *
     * The axes had been crossed. `kind` says what sort of value changed;
     * `partial` says the record of it stops short. A variant that bakes in a
     * state leaves the state axis with nothing to say, and nothing could see
     * it: the earlier fix to this same cell was verified against `scalar`,
     * the first combination, and `text` is the third.
     */
    text: {
      before: sampleTextChange.before,
      after: sampleTextChange.after,
      recorded: true,
      truncated: false,
    },
    // Changed, and the values were not kept — not an empty-to-empty diff.
    unrecorded: { before: null, after: null, recorded: false, truncated: false },
  }[kind]!;

  /**
   * The two states this cell used to declare and never render.
   *
   * It read `variant` and nothing else, so `partial` and `overflow` drew
   * exactly what `default` drew — two of the 37 counted. `partial` is
   * this component's `truncated`: the value was recorded and the record stops
   * short, which is a third claim beside "changed" and "not recorded".
   */
  const stated = is(state, "overflow")
    ? { before: LONG_VALUE, after: `${LONG_VALUE} and then some`, recorded: true }
    : is(state, "partial")
      ? { truncated: true }
      : {};

  return (
    <DiffViewer
      change={{ field: "status", label: t("status"), ...change, ...stated }}
      className="w-full"
    />
  );
}

export const diffViewerCell: CatalogRenderer = (args) => <DiffViewerCell {...args} />;
