import type { CatalogMeta } from "../types";

export const windowProviderEntry: CatalogMeta = {
  name: "WindowProvider",
  importPath: "@/components/ui/window",
  sourcePath: "src/components/ui/window.tsx",
  kind: "layout",
  summary: "Floating panels that move, resize, minimise and maximise, with a taskbar.",
  whenNotToUse:
    "For anything that should block the page until it is answered. That is a dialog — a window is a workspace the operator keeps, not a question they must close.",
  keywords: ["window", "floating", "panel", "workspace", "resize", "minimise", "taskbar", "multi"],
  skills: [
    "window-manager",
    "component-standards",
    "a11y-rtl",
    "performance-budget",
    "operator-experience",
  ],
  related: ["Modal", "ConfirmDialog", "Sheet"],
  variants: {},
  states: ["default", "minimal", "long"],
  overlay: {
    open: "click",
    states: ["minimal", "long"],
  },
  props: [
    {
      name: "open",
      type: "(request: OpenWindowRequest) => void",
      required: true,
      description:
        "From useWindowManager(). Re-opening an id focuses that window rather than making a second — two windows of one thing is how a duplicate connection opens unnoticed.",
    },
    {
      name: "isSuspended",
      type: "(id: string) => boolean",
      required: true,
      description:
        "True while a window is minimised or the tab is hidden. Exposed rather than acted on, because only the content knows whether its stream may drop messages or must not.",
    },
  ],
  example: `<WindowProvider>{app}</WindowProvider>\n\nconst windows = useWindowManager();\nwindows.open({ id: \`logs:\${node.id}\`, title: node.name, content: <LogTail nodeId={node.id} /> });`,
};
