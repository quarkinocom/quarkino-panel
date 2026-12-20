import type { CatalogMeta } from "../types";

export const codeBlockEntry: CatalogMeta = {
  name: "CodeBlock",
  importPath: "@/components/ui/code-block",
  sourcePath: "src/components/ui/code-block.tsx",
  kind: "primitive",
  summary: "A block of code, shown as code and never mirrored.",
  whenNotToUse:
    "For syntax colouring, which this deliberately does not do: shiki is ~11 MB unpacked, @shikijs/langs alone is 8.25 MB, and every code sample in this base is TSX — a fork with real multi-language documentation should add it on that page, at build time, where the languages are known. For a Latin identifier inside a sentence, this is a whole box where a dir=ltr span is the answer. For a live log this is LogTail, which caps, drops from the head and follows. For a value somebody edits, an Input or the Editor's own code block.",
  keywords: [
    "code",
    "snippet",
    "sample",
    "pre",
    "monospace",
    "syntax",
    "copy",
    "line numbers",
    "highlight",
  ],
  skills: ["a11y-rtl", "component-standards", "design-system"],
  related: ["CopyButton", "LogTail", "Editor"],
  variants: { lines: ["plain", "numbered"], mark: ["none", "highlighted"] },
  states: ["default", "long", "overflow"],
  props: [
    {
      name: "code",
      type: "string",
      required: true,
      description: "The source. Never translated — code is not language.",
    },
    {
      name: "caption",
      type: "string",
      description:
        "A filename or a label above the block. It is dir=ltr and truncates from the correct end, because a Latin filename in a Persian panel otherwise loses its beginning rather than its extension.",
    },
    {
      name: "label",
      type: "string",
      description:
        "The block's name when the caption alone does not say it; required when there is no caption. The block is a tab stop, so it is a named region, and one of the two is required by the type.",
    },
    {
      name: "copy",
      type: "{ label: string; copiedLabel: string }",
      description:
        "The words on the copy control and what it says once it has copied. Both together, because a copy button with no name is an icon nobody can identify and one that never confirms looks broken. The copied value is the code alone — the line numbers are outside it, which is the reason they are rendered rather than prefixed.",
    },
    {
      name: "lineNumbers",
      type: "boolean",
      default: "false",
      description:
        "Number the lines. Off by default: a four-line sample does not need them, and they are aria-hidden because a screen reader counting to twenty before each line is not reading code.",
    },
    {
      name: "highlightLines",
      type: "readonly number[]",
      description:
        "1-based lines to mark — the one that matters in a sample of twenty. Marked by a background and a bar on the line's inline start, because a highlight that is only a colour is exactly the case a11y-rtl forbids: the reader is being told this line and not the others.",
    },
    {
      name: "maxLines",
      type: "number",
      description:
        "Cap the height and let it scroll, in lines rather than pixels — a pixel cap is a guess about the font that stops being true the moment the panel is re-branded.",
    },
  ],
  example: `<CodeBlock
  caption="proxy.ts"
  code={source}
  lineNumbers
  highlightLines={[12]}
  copy={{ label: t("copy"), copiedLabel: t("copied") }}
/>`,
};
