import type { CatalogMeta } from "../types";

export const copyButtonEntry: CatalogMeta = {
  name: "CopyButton",
  importPath: "@/components/ui/copy-button",
  sourcePath: "src/components/ui/copy-button.tsx",
  kind: "composed",
  summary: "Puts a value on the clipboard and says so, inside the control that did it.",
  whenNotToUse:
    "Only where the entire result of the action is the control itself — nothing on the page changed, nothing on a server changed, and what did change is somewhere no screen can show. Anything that changed state elsewhere is a Toast, which can name what happened and can carry undo; `loading-and-feedback`'s table is right and this is its one narrow exception. It is also not a way to display the value: a value an operator needs to read belongs on the screen, with this beside it.",
  keywords: ["copy", "clipboard", "duplicate", "token", "identifier", "confirmation", "copied"],
  skills: ["loading-and-feedback", "component-standards", "a11y-rtl"],
  related: ["Button", "Toast", "LogTail"],
  variants: { variant: ["ghost", "outline", "primary"], size: ["sm", "md"] },
  states: ["default", "hover", "focus-visible", "disabled", "confirmed"],
  undemonstrated: {
    confirmed:
      "The confirmation only exists after a clipboard write resolves, and a catalogue cell has no origin permission to write to the clipboard — so this cell shows the control that produces it rather than the state itself. Button's own `confirmed` cell demonstrates the appearance; `tests/components/copy-button.test.tsx` proves the write is what triggers it.",
  },
  props: [
    {
      name: "value",
      type: "string | (() => string)",
      required: true,
      description:
        "What goes on the clipboard. A function for a value that only exists at the moment of the press — the lines currently in a log buffer, a total still counting.",
    },
    {
      name: "copiedLabel",
      type: "ReactNode",
      required: true,
      description:
        "What it says once the value is actually on the clipboard. Announced, not only drawn.",
    },
    {
      name: "copiedMs",
      type: "number",
      default: "1500",
      description: "How long that confirmation stays before the control offers the action again.",
    },
    {
      name: "onError",
      type: "(error: unknown) => void",
      description:
        "The write did not happen. Worth wiring: navigator.clipboard is absent on an insecure origin and rejects when permission is refused, and a button that confirms anyway is reporting a copy that never took place.",
    },
    {
      name: "onCopied",
      type: "(value: string) => void",
      description: "The write succeeded, with the text that was written.",
    },
    {
      name: "variant",
      type: '"primary" | "outline" | "ghost" | "danger"',
      default: '"ghost"',
      description:
        "Passed through to Button. Defaults to ghost — copying stands beside the thing it copies and is never a screen's primary action.",
    },
  ],
  example: `<CopyButton\n  value={record.id}\n  copiedLabel={t("copied")}\n  onError={() => toast.error(t("copy-failed"))}\n>\n  {t("copy")}\n</CopyButton>`,
};
