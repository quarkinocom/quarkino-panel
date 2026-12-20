import { HelpPanel } from "@/components/ui/help-panel";
import { TourProvider, useRegisterHelp } from "@/components/ui/tour";
import { shellHelp } from "@/content/help/shell";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/** `empty` is a screen that registered nothing: no button, not an empty drawer. */
function HelpPanelCell({ state }: RenderArgs) {
  useRegisterHelp(is(state, "empty") ? null : shellHelp);
  return <HelpPanel />;
}

export const helpPanelCell: CatalogRenderer = (args) => (
  <TourProvider>
    <HelpPanelCell {...args} />
  </TourProvider>
);
