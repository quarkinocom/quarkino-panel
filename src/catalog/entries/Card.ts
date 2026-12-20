import type { CatalogMeta } from "../types";

export const cardEntry: CatalogMeta = {
  name: "Card",
  importPath: "@/components/ui/card",
  sourcePath: "src/components/ui/card.tsx",
  kind: "layout",
  summary: "A bounded surface that groups one subject's content and the actions on it.",
  whenNotToUse:
    "It draws a surface and nothing else — it has no states of its own, deliberately. A region that loads, fails or comes back empty is a Section, inside the card. A sentence stating a condition is an Alert; the tone here colours a container, it does not make a claim. A dashboard tile is DashboardGrid, which already carries ordering, sizing, staleness and per-widget refresh. A record page is DetailShell. Anything that floats over the page is Popover, Modal or Sheet, which portal and own focus. A clickable card is a CardTarget in its title, stretched over the card — not the card handed to a <button> through asChild, which put the title inside the button where a heading is not a heading and every <div> of the card broke the content model. asChild is for an <a> that is the whole card and nothing else. And an interactive card may not contain another link or button — the target covers it and the inner control is unreachable — so a card with its own actions is a static card whose title carries the link.",
  keywords: [
    "card",
    "panel",
    "tile",
    "box",
    "surface",
    "container",
    "group related content",
    "bordered box",
    "media card",
    "clickable card",
    "stretched link",
    "row card",
    "header footer",
  ],
  skills: ["design-system", "component-standards", "a11y-rtl", "responsive", "ui"],
  related: ["Section", "DashboardGrid", "DetailShell", "AspectRatio", "Alert", "Table"],
  variants: {
    tone: ["neutral", "success", "warning", "danger", "info"],
  },
  states: [
    "default",
    "hover",
    "focus-visible",
    "active",
    "disabled",
    "loading",
    "empty",
    "minimal",
    "long",
  ],
  props: [
    {
      name: "tone",
      type: '"neutral" | "success" | "warning" | "danger" | "info"',
      default: '"neutral"',
      description:
        "Which ground it sits on, from the same values Alert uses so the two agree when they sit side by side. A tone colours a container whose contents belong to a condition — a degraded environment, a queue that has breached its threshold. It does not state the condition; that sentence is an Alert's.",
    },
    {
      name: "interactive",
      type: "boolean",
      default: "false",
      description:
        "The whole card is one target. It adds the hover and focus affordance and nothing else, because a surface cannot be a control — put a CardTarget (a real <button>, or a <Link> through its asChild) in the CardTitle and it is stretched over the card, so the title stays a heading. Every clickable card in the sources this was ported from was a <div> with onClick, which is reachable by neither a keyboard nor a screen reader.",
    },
    {
      name: "asChild",
      type: "boolean",
      default: "false",
      description:
        "Render the child element instead of a div, merging these props onto it. For an <a> that is the whole card: a link may hold a heading, a <button> may not. A card that behaves as a button is a CardTarget in its title.",
    },
    {
      name: "disabled",
      type: "boolean",
      default: "false",
      description:
        "Only meaningful with interactive: it drops the affordance, and with asChild applies aria-disabled to the card. The CardTarget still needs its own disabled — this is the surface half. A disabled link is not a thing; render the card non-interactive instead.",
    },
    {
      name: "className",
      type: "string",
      description:
        "Merged last. The card deliberately sets no width and no overflow: it sizes to its container, and it does not clip, because a clipping card would trap DataTable's sticky header and TableScroll's pinned column in a box that never scrolls.",
    },
  ],
  example: `<Card aria-labelledby={titleId}>\n  <CardMedia ratio="16:9">\n    <Image src={media.src} alt={media.alt} fill className="object-cover" />\n  </CardMedia>\n  <CardHeader>\n    <CardTitle id={titleId}>{t("title")}</CardTitle>\n    <CardAction>\n      <Button size="sm" variant="ghost" aria-label={t("options")}>…</Button>\n    </CardAction>\n  </CardHeader>\n  <CardContent>\n    <Section status={status} empty={<EmptyState … />} onRetry={refetch}>\n      {children}\n    </Section>\n  </CardContent>\n  <CardFooter>\n    <Button size="sm">{t("open")}</Button>\n  </CardFooter>\n</Card>`,
};
