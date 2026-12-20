import { Progress } from "@/components/ui/progress";
import type { ProgressLayout, ProgressReadout, ProgressTone } from "@/components/ui/progress";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Seven states of one bar, and the three that are usually conflated.
 *
 * `loading` is the bar with **no value** — the task is running and its length
 * is not knowable. `zero` is a known 0 %: it has started and nothing is done.
 * `empty` is a `max` of zero: there is nothing in the queue at all, so no
 * percentage exists to print and the readout goes rather than saying 0 %.
 * Three different facts, and a component that drew them the same would make an
 * idle queue look like a stalled job.
 *
 * `delayed` is off throughout. The 200 ms threshold is real and is the default
 * on the component; a catalogue page that faded 252 cells in would be measuring
 * the threshold rather than showing the bar, and the visual gate would be
 * screenshotting whichever frame it arrived on.
 */
export const progressCell: CatalogRenderer = ({ state, variant, t }) => {
  const tone = (variant.tone ?? "progress") as ProgressTone;
  const size = (variant.size ?? "md") as "sm" | "md";
  const readout = (variant.readout ?? "percent") as ProgressReadout;
  const layout = (variant.layout ?? "stacked") as ProgressLayout;

  const shared = { tone, size, readout, layout, delayed: false as const };

  return (
    <div className="w-56 max-w-full">
      <Progress
        {...shared}
        label={is(state, "long") ? t("long-label") : t("progress-label")}
        // `undefined` is the whole of what makes it indeterminate, so it is
        // spelled out rather than left off.
        value={
          is(state, "loading") ? undefined : is(state, "zero") ? 0 : is(state, "partial") ? 100 : 62
        }
        max={is(state, "empty") ? 0 : 100}
        description={
          is(state, "empty")
            ? t("progress-nothing")
            : is(state, "error")
              ? t("progress-stopped")
              : is(state, "partial")
                ? t("progress-partial")
                : t("progress-description")
        }
      />
    </div>
  );
};
