import type { CatalogMeta } from "../types";

export const toastEntry: CatalogMeta = {
  name: "Toast",
  importPath: "@/components/ui/toast",
  sourcePath: "src/components/ui/toast.tsx",
  kind: "primitive",
  summary: "Reports that an action finished, without interrupting.",
  whenNotToUse:
    "Not for anything that must be acted on — a toast leaves. An error the operator has to resolve belongs in the page, next to what caused it. And a pending toast is only for an action whose control has left the screen; while the control is still visible, its own loading state owns the wait — loading-and-feedback's table.",
  keywords: ["notification", "snackbar", "undo", "saved", "feedback", "announce", "pending"],
  skills: ["loading-and-feedback", "ux", "a11y-rtl"],
  related: ["Alert", "ConfirmDialog"],
  variants: { variant: ["success", "error", "warning", "info", "pending"] },
  states: ["default"],
  /**
   * The tones are behind the button, and until recently nothing had rendered
   * any of them.
   *
   * A toast is raised, not drawn: the cell is a `<Button>` whose `onClick`
   * asks for one in the declared tone, so `/catalog/Toast` was four identical
   * *Open* buttons under four headings — `/catalog/Popover`'s picture before
   * The overlay rule, on the axis it does not reach. `states` is keyed on the state
   * axis and this entry has one state; what varies is the variant. `pending`
   * is the fifth value on that axis: not an outcome tone but the phase
   * before one, raised through `toast.pending()` and held apart from the four
   * tones by the same surface comparison.
   *
   * `default` rather than a state of its own, and it is the only state there
   * is: a toast at rest is a toast that has not been raised. It is safe to
   * name here for the reason `overlay.states` may not name it — a
   * variant-borne surface is compared only against the same surface in the
   * other combinations, so there is no baseline in the comparison to spoil.
   */
  overlay: { open: "click", variantBorne: "default" },
  props: [
    {
      name: "title",
      type: "string",
      required: true,
      description: "Say what happened. “Published”, not “Success”.",
    },
    {
      name: "description",
      type: "string",
      description: "A second line, where the title alone would be cryptic.",
    },
    {
      name: "action",
      type: "{ label, onClick }",
      description:
        "Undo. Better than asking permission first, where the action is reversible. Clicking it dismisses the toast, so an undo cannot be clicked twice.",
    },
    {
      name: "requestId",
      type: "string",
      description: "Shown on failures so a user can quote it to support.",
    },
    {
      name: "duration",
      type: "number",
      default: "6000",
      description: "Milliseconds before it leaves. Paused on hover and on focus.",
    },
    {
      name: "pending(options)",
      type: "(options: { title, description? }) => () => void",
      description:
        "On the hook's return value: report an action still in flight — spinner, no auto-dismiss — where the control that started it has left the screen. Returns the closure that ends the report; raise the outcome as its own toast, so a screen reader hears it.",
    },
    {
      name: "dismiss(id) · dismissAll()",
      type: "(id: ToastId) => void · () => void",
      description:
        "On the hook's return value. toast() returns the id dismiss() takes, for a toast that stopped being true — Offline once the connection is back. dismissAll() is what Close all does, pending cards included.",
    },
    {
      name: "limit",
      type: "number",
      default: "3",
      description:
        "On ToastProvider: how many cards stand at once. The oldest leaves first and a pending card never leaves to make room. From two cards up a Close all (n) button sits above the stack — outside every toast, so it is not announced, and the next Tab after the oldest card.",
    },
  ],
  example: `const toast = useToast();\ntoast({ variant: "success", title: "Published" });\n\n// An action whose control has left the screen:\nconst settle = toast.pending({ title: "Uploading…" });\n// …later\nsettle();\ntoast({ variant: "success", title: "Uploaded" });`,
};
