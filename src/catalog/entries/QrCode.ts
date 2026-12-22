import type { CatalogMeta } from "../types";

export const qrCodeEntry: CatalogMeta = {
  name: "QrCode",
  importPath: "@/components/ui/qr-code",
  sourcePath: "src/components/ui/qr-code.tsx",
  kind: "primitive",
  summary: "A code a phone scans, drawn in the browser from a link or a setup address.",
  whenNotToUse:
    "For a code the server already draws, with its own size and margin: show that image instead of drawing a second one that may disagree. Never as the only way in: the value goes beside it as text with a copy button, for the person who cannot scan. Not for more than 213 bytes, where the code gets too dense for a phone across a desk; it draws its fallback instead.",
  keywords: ["qr", "qr code", "scan", "phone", "authenticator", "two-factor", "link", "barcode"],
  skills: ["component-standards", "a11y-rtl", "security-review"],
  related: ["CopyButton", "CodeBlock"],
  variants: {},
  states: ["default", "long", "overflow"],
  props: [
    {
      name: "value",
      type: "string",
      required: true,
      description: "What the phone reads. Sent as UTF-8 bytes, so Persian text scans as Persian.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "The picture's name for a screen reader, already translated. Never the value: it may be a secret.",
    },
    {
      name: "fallback",
      type: "ReactNode",
      required: false,
      description: "Drawn instead when the value is too long for a code.",
    },
  ],
  example: `<QrCode value={setup.otpauthUri} label={t("scan-label")} />`,
};
