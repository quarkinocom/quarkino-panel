import * as React from "react";
import { Toolbar } from "@/components/ui/toolbar";
import type { ToolbarEntry, ToolbarItem } from "@/components/ui/toolbar";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * Four formatting controls, which is the densest row of peers a panel draws and
 * the case the shared hint exists for. The glyphs are paths rather than an icon
 * package, the same argument `editor-toolbar.tsx` makes.
 */
function ToolbarGlyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true" focusable="false">
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const TOOLBAR_GLYPHS = {
  bold: "M7 5h6a3.5 3.5 0 0 1 0 7H7Zm0 7h7a3.5 3.5 0 0 1 0 7H7Z",
  italic: "M15 5h-4m2 0-3 14m3 0H9",
  underline: "M7 4v6a5 5 0 0 0 10 0V4M6 20h12",
  strike:
    "M5 12h14M8 8a3.2 3.2 0 0 1 3.4-3h1.6a3 3 0 0 1 3 2.6m-8.6 8.8A3.2 3.2 0 0 0 12 19h1a3 3 0 0 0 3-2.7",
};

function ToolbarCell({ state, variant, t }: RenderArgs) {
  const [on, setOn] = React.useState<string[]>(is(state, "active") ? ["bold"] : []);

  const base: Omit<ToolbarItem, "onSelect">[] = [
    {
      key: "bold",
      label: t("bold"),
      icon: <ToolbarGlyph d={TOOLBAR_GLYPHS.bold} />,
      shortcut: "Ctrl+B",
      keyshortcuts: "Control+B",
    },
    {
      key: "italic",
      label: t("italic"),
      icon: <ToolbarGlyph d={TOOLBAR_GLYPHS.italic} />,
      shortcut: "Ctrl+I",
      keyshortcuts: "Control+I",
    },
    {
      key: "underline",
      label: t("underline"),
      icon: <ToolbarGlyph d={TOOLBAR_GLYPHS.underline} />,
      shortcut: "Ctrl+U",
      keyshortcuts: "Control+U",
    },
    {
      key: "strike",
      label: t("strike"),
      icon: <ToolbarGlyph d={TOOLBAR_GLYPHS.strike} />,
      shortcut: "Ctrl+Shift+S",
      keyshortcuts: "Control+Shift+S",
    },
  ];

  // More controls than the cell is wide, so the row has to scroll rather than
  // push the page sideways.
  const items = is(state, "overflow")
    ? [...base, ...base, ...base].map((item, index) => ({ ...item, key: `${item.key}-${index}` }))
    : base;

  // A separator and a spacer among the controls, because both are part of the
  // contract and neither is somewhere the arrow keys may land.
  const entries: ToolbarEntry[] = [
    ...items.slice(0, 2).map(withState),
    { kind: "separator", key: "rule" },
    ...items.slice(2).map(withState),
  ];

  return (
    <Toolbar
      label={t("formatting")}
      size={(variant.size ?? "md") as "md"}
      variant={(variant.variant ?? "boxed") as "boxed"}
      items={entries}
    />
  );

  function withState(item: Omit<ToolbarItem, "onSelect">): ToolbarItem {
    return {
      ...item,
      pressed: on.includes(item.key),
      disabled: is(state, "disabled"),
      onSelect: () =>
        setOn((current) =>
          current.includes(item.key)
            ? current.filter((key) => key !== item.key)
            : [...current, item.key],
        ),
    };
  }
}

export const toolbarCell: CatalogRenderer = (args) => <ToolbarCell {...args} />;
