import type { CatalogMeta } from "../types";

export const copyableValueEntry: CatalogMeta = {
  name: "CopyableValue",
  importPath: "@/components/ui/copyable-value",
  sourcePath: "src/components/ui/copyable-value.tsx",
  kind: "composed",
  summary: "A machine-readable value with the control that puts it on the clipboard.",
  whenNotToUse:
    'For a value a person wrote and reads — a name, a title, a note — this is the wrong treatment twice over: monospace says machine, and dir="ltr" isolates a run that may not be Latin. That is RecordIdentity, whose primary line carries dir="auto" so a Persian value truncates from the right end. For a copy control that is not standing beside the value it copies — a whole payload, a log buffer, a generated command — use CopyButton directly. And a quantity is not an identifier: a number a person reads goes through NumberValue and takes the locale\'s digits, where a code must not.',
  keywords: [
    "copy a code",
    "reference number",
    "tracking code",
    "account number",
    "request id",
    "clipboard cell",
    "monospace value",
    "identifier",
    "copy",
    "clipboard",
  ],
  skills: ["a11y-rtl", "i18n", "component-standards", "ui"],
  related: ["CopyButton", "MissingValue", "RecordIdentity", "Kbd", "NumberValue"],
  variants: {},
  states: ["default", "empty", "overflow"],
  props: [
    {
      name: "value",
      type: "string | null | undefined",
      required: true,
      description:
        'The code. Rendered through identifierProps() — monospace, tabular, and dir="ltr" so the bidi algorithm cannot reorder it inside a Persian row, and never with the locale\'s digits, because req_8f2c41ab in Persian digits is a different string. null, undefined or empty renders as a MissingValue with no copy control beside it.',
    },
    {
      name: "absent",
      type: "string",
      description:
        "Which absence an empty value is, in words, already translated. Required by the type whenever `value` can be null.",
    },
    {
      name: "copyLabel",
      type: "string",
      required: true,
      description: "What the copy control is called, already translated. It is an icon button.",
    },
    {
      name: "copiedLabel",
      type: "string",
      required: true,
      description:
        "What it says once the value is on the clipboard, already translated. At this size Button keeps the announcement and drops the written word, so the control cannot change width in the middle of a row.",
    },
  ],
  example: `<CopyableValue
  value={row.reference}
  copyLabel={t("copy-reference")}
  copiedLabel={t("copied")}
/>`,
};
