import type { CatalogMeta } from "../types";

export const confirmDialogEntry: CatalogMeta = {
  name: "ConfirmDialog",
  importPath: "@/components/ui/alert-dialog",
  sourcePath: "src/components/ui/alert-dialog.tsx",
  kind: "primitive",
  summary: "A dialog that asks before something irreversible happens.",
  whenNotToUse:
    "Where the action is reversible, a Toast with undo is better UX and better engineering than asking permission first. Initial focus is on Cancel, deliberately: a stray Enter gives the safe answer. And a failure is written inside the dialog rather than in a toast behind it, so the operator reads it where they are looking.",
  keywords: ["confirm", "destructive", "are you sure", "delete", "alert dialog"],
  skills: ["ux", "a11y-rtl", "component-standards"],
  related: ["Modal", "Toast"],
  variants: {
    tone: ["default", "danger"],
  },
  states: ["default", "loading"],
  overlay: {
    open: "click",
    states: ["loading"],
  },
  props: [
    {
      name: "onConfirm",
      type: "(reason?: string) => void | Promise<unknown>",
      required: true,
      description:
        "The action. A promise is awaited: the button shows its loading state, Escape and Cancel are refused, and the dialog closes when it resolves and stays open with the error inside it when it rejects. Focus stays in the dialog throughout, and a plain function closes it at once.",
    },
    {
      name: "reason",
      type: "{ label: string; placeholder?: string; required?: boolean }",
      description:
        "Asks for an attributable reason, handed to onConfirm. With required, the action stays disabled until one is typed.",
    },
    {
      name: "pending",
      type: "boolean",
      description:
        "Busy, for a caller that runs the wait itself rather than returning the promise.",
    },
    {
      name: "tone",
      type: '"default" | "danger"',
      default: '"default"',
      description: "Colours the confirm button, and the medallion when there is one.",
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description:
        "The glyph beside the title, in Modal's ModalMedallion so it is the same tile every dialog uses. An alert sign unless one is named. Its tone follows tone, so a destructive confirmation cannot get a reassuring glyph.",
    },
    {
      name: "typed",
      type: "string",
      description:
        "A word the operator types before the action is allowed, for a deletion nothing can bring back. Shown in the panel's digits and matched in either.",
    },
    {
      name: "dryRun",
      type: "{ title: string; run: () => Promise<readonly React.ReactNode[]> }",
      description:
        "Asks what the action would do when the dialog opens and lists the answer. The action waits for it, and a check that failed can be run again.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description:
        "Whatever else the decision needs, such as where to move what is left. Pair with disabled while a field in it is not ready.",
    },
  ],
  example: `<ConfirmDialog open={open} onOpenChange={setOpen} onConfirm={remove}\n  title="Delete this record?" />`,
};
