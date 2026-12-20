import type { CatalogMeta } from "../types";

export const holdToConfirmButtonEntry: CatalogMeta = {
  name: "HoldToConfirmButton",
  importPath: "@/components/ui/hold-to-confirm-button",
  sourcePath: "src/components/ui/hold-to-confirm-button.tsx",
  kind: "composed",
  summary: "A destructive action that has to be held down, not clicked.",
  whenNotToUse:
    'Not for a consequential action. `ux` requires a destructive confirm to name what will be affected and how many — "Delete 47 records" beats "Are you sure?" — and a button has nowhere to put that sentence, so those keep ConfirmDialog. This is the rung below it: friction on a per-row action an operator does often and must not do by accident. It is also not free — sustaining a press is hostile to some motor impairments, so where that is a real part of the operator population the guard is a dialog. And it is not a general press treatment: a button whose action is not destructive should just be a Button.',
  keywords: [
    "hold",
    "press and hold",
    "long press",
    "confirm",
    "destructive",
    "delete",
    "guard",
    "friction",
    "undo",
  ],
  skills: ["ux", "a11y-rtl", "component-standards", "loading-and-feedback"],
  related: ["ConfirmDialog", "Button", "Toast", "BulkActionBar"],
  variants: { variant: ["primary", "outline", "ghost", "danger"], size: ["sm", "md"] },
  states: ["default", "hover", "focus-visible", "active", "disabled", "loading", "confirmed"],
  props: [
    {
      name: "onConfirm",
      type: "() => void",
      required: true,
      description:
        "Fires when the hold completes. There is no click path — a click that also worked would make the friction optional.",
    },
    {
      name: "holdingLabel",
      type: "ReactNode",
      required: true,
      description:
        "What it says while being held. Rendered into the same grid cell as the resting label, so the control is sized for the longer of the two and does not resize when they swap.",
    },
    {
      name: "holdMs",
      type: "number",
      default: "1500",
      description: "How long the press has to last.",
    },
    {
      name: "variant",
      type: '"primary" | "outline" | "ghost" | "danger"',
      default: '"danger"',
      description: "Passed through to Button. Defaults to danger, which is what this is for.",
    },
    {
      name: "confirmed",
      type: "boolean",
      description:
        "Passed through to Button, and the caller's — this component runs no confirmation timer of its own, because what happens after a destructive action is a screen's decision. Requires confirmedLabel.",
    },
    {
      name: "confirmedLabel",
      type: "ReactNode",
      description: "What it says once it has fired. Required whenever confirmed is passed.",
    },
  ],
  example: `<HoldToConfirmButton\n  holdingLabel={t("holding")}\n  onConfirm={() => remove(record.id)}\n>\n  {t("delete")}\n</HoldToConfirmButton>`,
};
