import type { CatalogMeta } from "../types";

export const workspaceSwitcherEntry: CatalogMeta = {
  name: "WorkspaceSwitcher",
  importPath: "@/components/ui/workspace-switcher",
  sourcePath: "src/components/ui/workspace-switcher.tsx",
  kind: "primitive",
  summary:
    "Which workspace the operator is inside, named on the trigger, and a menu of the others to move to.",
  whenNotToUse:
    "A workspace is the container everything else hangs off, and moving between them changes every list and every cache key. Narrowing one list is a filter, and the question a list was opened with is ListShell's scope strip. The switcher fetches nothing and draws nothing below two workspaces, so the header wires it through useWorkspace() rather than handing it a request.",
  keywords: [
    "workspace",
    "switch workspace",
    "switcher",
    "context",
    "container",
    "change context",
    "where am I",
  ],
  skills: ["operator-experience", "data-layer", "a11y-rtl"],
  related: ["DropdownMenu", "ListShell", "Select"],
  variants: {},
  states: ["default", "empty", "long"],
  overlay: {
    open: "click",
    states: ["long"],
  },
  undemonstrated: {
    empty:
      "One workspace draws nothing, and the absence is the behaviour this state is about: a menu with a single entry is furniture, and a control with nothing to do is not drawn. The empty cell is exactly what an operator with one workspace meets.",
  },
  props: [
    {
      name: "workspaces",
      type: "readonly Workspace[]",
      description:
        "`{ id, name }`, in the order the backend gave. Fewer than two and nothing is drawn: one workspace is nowhere to switch to.",
    },
    {
      name: "current",
      type: "Workspace | null",
      description:
        "The one the operator is inside. The trigger names it, always, so the switcher says where you are before it offers to move you.",
    },
    {
      name: "onSelect",
      type: "(id: string) => void",
      description:
        "Called with the chosen id. In the shell this is `useWorkspace().select`, which writes `?workspace=` and remembers the choice.",
    },
    {
      name: "trigger",
      type: "ReactElement",
      description:
        "The button to open it from, where the caller draws the workspace's name itself, as the sidebar's head does. Absent, the switcher draws its own.",
    },
  ],
  example: `const { workspaces, state, select } = useWorkspace();\n<WorkspaceSwitcher workspaces={workspaces} current={currentOf(state)} onSelect={select} />`,
};
