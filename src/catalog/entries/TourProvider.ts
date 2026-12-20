import type { CatalogMeta } from "../types";

export const tourProviderEntry: CatalogMeta = {
  name: "TourProvider",
  importPath: "@/components/ui/tour",
  sourcePath: "src/components/ui/tour.tsx",
  kind: "composed",
  summary: "Coach marks over real UI, from content authored as data.",
  whenNotToUse:
    "As a fix for a confusing screen. A five-step tour documents a design problem rather than solving one — fix the information architecture, then a two-step tour points out the one genuinely non-obvious thing.",
  keywords: ["tour", "onboarding", "coach", "walkthrough", "guide", "steps", "help"],
  skills: ["help-and-onboarding", "a11y-rtl", "i18n", "ux"],
  related: ["HelpPanel", "Hint", "Modal"],
  variants: {},
  states: ["default", "read-only"],
  props: [
    {
      name: "store",
      type: "TourDismissalStore",
      default: "localTourDismissalStore",
      description:
        "Per user, per tour, versioned. Neither backend has an endpoint for it, so “per user” means per user on this browser until a fork has somewhere better. Raising a tour's version makes it eligible again for people who saw the old one.",
    },
    {
      name: "autoStart",
      type: "boolean",
      default: "false",
      description:
        "A tour that starts itself is right for a first encounter and wrong for a component catalogue, so the choice belongs to the app rather than to the mechanism.",
    },
  ],
  example: `<TourProvider autoStart>\n  <AppShell />\n</TourProvider>\n\n// on a screen:\nuseRegisterHelp(shellHelp);\n<TourAnchor id={SHELL_ANCHORS.palette}>{trigger}</TourAnchor>`,
};
