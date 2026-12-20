import { FileTextIcon, HistoryIcon, SaveIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CommandPaletteProvider, useCommandPalette } from "@/components/ui/command-palette";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * `DashboardGrid` in the catalogue.
 *
 * The fixture deliberately contains a widget whose resolver failed, a stat of
 * zero and a list of nothing — the three payloads that look the same to a
 * naive renderer and mean three different things to an operator.
 */
/**
 * Both chart entries in one place.
 *
 * `zero` on the gauge is the state `component-catalog` keeps separate from
 * `empty` for a reason a gauge shows better than anything else: an empty gauge
 * has no measurement, and a zero gauge has one and it is nought. They are
 * different facts and they look different here.
 */
/**
 * The palette opens over everything, so the cell is a button rather than a
 * rendered panel: a matrix of twelve open palettes stacked on one another would
 * show nothing about any of them.
 */
function paletteItems(t: (key: string) => string) {
  return [
    {
      id: "p1",
      kind: "destination" as const,
      label: t("overview"),
      group: t("actions"),
      href: "#",
      icon: <FileTextIcon />,
    },
    {
      id: "p2",
      kind: "destination" as const,
      label: t("activity"),
      group: t("actions"),
      href: "#",
      icon: <HistoryIcon />,
    },
    // An icon and the chord the row is also bound to. Demonstration
    // only: nothing on the catalogue page binds Mod+S.
    {
      id: "p3",
      kind: "action" as const,
      label: t("save"),
      group: t("actions"),
      run: () => {},
      icon: <SaveIcon />,
      shortcut: "Mod+S",
    },
  ];
}

function PaletteCell({ state, t }: RenderArgs) {
  const palette = useCommandPalette();
  return (
    <Button variant="outline" disabled={is(state, "disabled")} onClick={() => palette?.open()}>
      {t("open")}
    </Button>
  );
}

export const commandPaletteCell: CatalogRenderer = (args) => (
  <CommandPaletteProvider
    items={paletteItems(args.t)}
    // `loading` and `empty` are the two the seam decides: a search that is
    // still out, and a fork with no search endpoint at all.
    search={
      is(args.state, "read-only")
        ? undefined
        : is(args.state, "loading")
          ? () => new Promise(() => {})
          : async () => [{ label: args.t("overview"), hits: [] }]
    }
  >
    <PaletteCell {...args} />
  </CommandPaletteProvider>
);
