import type { CatalogMeta } from "../types";

export const modalEntry: CatalogMeta = {
  name: "Modal",
  importPath: "@/components/ui/modal",
  sourcePath: "src/components/ui/modal.tsx",
  kind: "primitive",
  summary: "A dialog that interrupts, with a focus trap and a backdrop.",
  whenNotToUse:
    "Confirming a destructive action is ConfirmDialog, which is an AlertDialog: announced differently, and it does not close on an outside click, so a stray click cannot dismiss a decision half-made. A panel attached to an edge is a Sheet. Something the operator can ignore should be a Popover or a Toast. And a dialog is the wrong shape for anything long: it caps at the viewport and scrolls inside itself, which is right for a form of six fields and wrong for a screen — that is a route.",
  keywords: [
    "dialog",
    "overlay",
    "popup",
    "interrupt",
    "focus trap",
    "header",
    "footer",
    "sections",
    "medallion",
    "scrolling dialog",
  ],
  skills: ["component-standards", "a11y-rtl", "window-manager", "loading-and-feedback"],
  related: ["ConfirmDialog", "Sheet", "Popover", "Toast"],
  variants: {
    layout: ["bare", "sections"],
    size: ["sm", "md", "lg", "xl"],
  },
  states: ["default", "minimal", "long"],
  overlay: {
    open: "click",
    states: ["minimal", "long"],
  },
  props: [
    {
      name: "dismissible",
      type: "boolean",
      default: "true",
      description:
        "`false` refuses Escape and a click outside and draws no close button, so the dialog ends only through a control inside it. For a dialog whose dismissal loses something for good, such as SecretOnce's secret shown once, and nothing else.",
    },
    {
      name: "isOpen",
      type: "boolean",
      required: true,
      description: "Controlled. Pair with useModal().",
    },
    {
      name: "onClose",
      type: "() => void",
      required: true,
      description: "Called by Escape, the backdrop and the close button.",
    },
    {
      name: "layout",
      type: '"bare" | "sections"',
      default: '"bare"',
      description:
        "bare is one box with no padding of its own, which is what this has always been. sections is a flex column for ModalMedia, ModalHeader, ModalBody and ModalFooter, which own their own spacing.",
    },
    {
      name: "size",
      type: '"sm" | "md" | "lg" | "xl"',
      default: '"md"',
      description:
        "A ceiling, not a width: the dialog is full-width under it, so a narrow viewport shrinks it rather than pushing the page sideways.",
    },
    {
      name: "mobile",
      type: '"sheet" | "full"',
      default: '"sheet"',
      description:
        "What a phone draws. Every dialog is a bottom sheet below md; full takes the whole screen, for more than five fields or a table.",
    },
    {
      name: "showCloseButton",
      type: "boolean",
      default: "true",
      description:
        "The close button in the header's corner. Turn it off where the footer already carries a dismissive action — and ModalHeader stops reserving room for it.",
    },
    {
      name: "ariaLabel",
      type: "string",
      description:
        "Names a dialog that renders no heading. Dropped when a ModalTitle is present, because aria-labelledby outranks it and the string would never be read.",
    },
    {
      name: "title",
      type: "React.ReactNode",
      required: true,
      description:
        "On ModalHeader. The heading, and what names the dialog — without one it announces as bare dialog, and nothing warns: Radix 1.1.23 ships its WarningProvider as a no-op.",
    },
    {
      name: "description",
      type: "React.ReactNode",
      description: "On ModalHeader. Associated as the dialog's description.",
    },
    {
      name: "medallion",
      type: "React.ReactNode",
      description:
        "On ModalHeader. A ModalMedallion beside the title, or above it when centred. Decoration — it is aria-hidden, so the title has to stand without it.",
    },
    {
      name: "align",
      type: '"start" | "center"',
      default: '"start"',
      description:
        "On ModalHeader. center stacks medallion, title and sentence on the centre line, and reserves for the close button on both sides so the centre stays true.",
    },
    {
      name: "tone",
      type: '"neutral" | "primary" | "info" | "success" | "warning" | "danger"',
      default: '"primary"',
      description:
        "On ModalMedallion. The same six semantic roles StatusChip and Checkbox use, so a fork re-brands them in the token block.",
    },
    {
      name: "scroll",
      type: "boolean",
      description:
        "On ModalBody. This region takes the leftover height and scrolls, so the header and footer stay put.",
    },
    {
      name: "layout (footer)",
      type: '"end" | "fill"',
      default: '"end"',
      description:
        "On ModalFooter. fill gives every action an equal column, so a long label and a short one are the same target.",
    },
  ],
  example: `const dialog = useModal();
<Modal isOpen={dialog.isOpen} onClose={dialog.closeModal} layout="sections" size="sm">
  <ModalHeader
    align="center"
    medallion={<ModalMedallion tone="success"><CheckIcon /></ModalMedallion>}
    title={t("saved")}
    description={t("saved-body")}
  />
  <ModalBody scroll>…</ModalBody>
  <ModalFooter layout="fill">
    <Button variant="outline" onClick={dialog.closeModal}>{t("close")}</Button>
    <Button onClick={done}>{t("panel-action")}</Button>
  </ModalFooter>
</Modal>`,
};
