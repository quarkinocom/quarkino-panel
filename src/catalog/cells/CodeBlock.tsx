import { CodeBlock } from "@/components/ui/code-block";
import { is, type CatalogRenderer } from "../cell-kit";

const SHORT = `export const proxy = {\n  matcher: ["/admin/:path*"],\n};`;

// Long enough to need the cap, and wide enough to need the scroller — the two
// states this entry declares are about the box rather than about the code.
const LONG = Array.from({ length: 24 }, (_, i) => `const step${i + 1} = await run(${i + 1});`).join(
  "\n",
);

const WIDE = `const descriptor = { method: "POST", path: "/admin/records/:id/transitions", body: { reason, actor, at } };`;

export const codeBlockCell: CatalogRenderer = ({ state, variant, t }) => (
  <CodeBlock
    caption="proxy.ts"
    code={is(state, "long") ? LONG : is(state, "overflow") ? WIDE : SHORT}
    lineNumbers={variant.lines === "numbered"}
    highlightLines={variant.mark === "highlighted" ? [2] : undefined}
    maxLines={is(state, "long") ? 6 : undefined}
    copy={{ label: t("copy"), copiedLabel: t("copied") }}
  />
);
