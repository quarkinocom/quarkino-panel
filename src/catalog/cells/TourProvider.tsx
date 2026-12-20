import { Button } from "@/components/ui/button";
import { TourAnchor, TourProvider, useHelp, useRegisterHelp } from "@/components/ui/tour";
import { shellHelp } from "@/content/help/shell";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * `read-only` is the fork with no inbox: the component renders nothing at all,
 * which is the state worth showing beside the four that render something.
 */
/**
 * `long` is the state the component behaves differently in: past 100 rows it
 * windows instead of mounting everything, and an entry that only ever showed
 * four rows would never exercise it.
 */
/**
 * The tour, driven by hand rather than on arrival.
 *
 * `autoStart` is off here on purpose: a catalogue of components where a tour
 * launches itself is a catalogue nobody can read.
 */
function TourCell({ state, t }: RenderArgs) {
  useRegisterHelp(is(state, "read-only") ? null : shellHelp);
  const help = useHelp();

  return (
    <TourAnchor id="shell-palette">
      <Button variant="outline" disabled={!help?.hasTour} onClick={() => help?.startTour()}>
        {t("open")}
      </Button>
    </TourAnchor>
  );
}

export const tourProviderCell: CatalogRenderer = (args) => (
  <TourProvider>
    <TourCell {...args} />
  </TourProvider>
);
