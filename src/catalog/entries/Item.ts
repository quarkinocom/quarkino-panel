import type { CatalogMeta } from "../types";

export const itemEntry: CatalogMeta = {
  name: "Item",
  importPath: "@/components/ui/item",
  sourcePath: "src/components/ui/item.tsx",
  kind: "primitive",
  summary:
    "One row of a list — something leading it, something identifying it, something to do about it.",
  whenNotToUse:
    "A row that invites comparison across its values is a Table, and a page of them from a server is a DataTable, which already carries sorting, paging, virtualisation and column preferences. One subject with media, a body and a footer is a Card — a card is a box and this is a row, and the difference that matters is list membership. A group with no rows is not an empty group, it is an EmptyState, whose action is required; rendering a list with nothing in it is how a working system comes to look broken. A row bound to one structure already has its own component — an event is AuditTimeline, a node is TreeView, a role against a capability is PermissionMatrix. And a row that is itself a link may not contain another link or button: nesting is invalid and the inner control is unreachable, so a row with its own actions is a static row whose title carries the link.",
  keywords: [
    "item",
    "list row",
    "list item",
    "row",
    "list",
    "member row",
    "person row",
    "avatar title description",
    "leading icon and trailing action",
    "settings row",
    "stacked list",
    "divided list",
    "card fallback for a table",
    "member",
  ],
  skills: ["component-standards", "design-system", "a11y-rtl", "responsive", "ui"],
  related: ["Card", "Table", "DataTable", "Avatar", "Badge", "EmptyState", "Separator"],
  variants: {
    variant: ["plain", "outline", "muted"],
    size: ["sm", "md"],
  },
  states: ["default", "hover", "focus-visible", "active", "disabled", "loading", "minimal", "long"],
  props: [
    {
      name: "variant",
      type: '"plain" | "outline" | "muted"',
      default: '"plain"',
      description:
        "Which ground the row sits on. plain draws none, which is what a row inside a Card or a separated group wants; outline gives each row its own bordered surface; muted sits it on the sunken ground. Pair outline with the group's default spacing rather than with separated — a rule between two bordered rows is a doubled line.",
    },
    {
      name: "size",
      type: '"sm" | "md"',
      default: '"md"',
      description:
        "Row density. Two values rather than four: an operator clearing a queue all day reads more rows per screen than one glancing at a summary, and a third value nobody can tell from its neighbours is an axis that documents nothing.",
    },
    {
      name: "interactive",
      type: "boolean",
      default: "false",
      description:
        "The whole row is one target. It adds the hover and focus affordance and nothing else, because a surface cannot be a control — pair it with asChild and supply a real <Link> or <button>. On a coarse pointer it also gives the row a 44px floor. Its parts — ItemMedia, ItemContent, ItemActions — render <span>s inside an interactive row, since a <button> takes phrasing content only; a static row keeps its <div>s. Every clickable row in the sources this was ported from was a <div> with an onClick, which is reachable by neither a keyboard nor a screen reader.",
    },
    {
      name: "asChild",
      type: "boolean",
      default: "false",
      description:
        "Render the child element instead, merging these props onto it. Inside an ItemGroup the <li> is kept and the child renders inside it — handing the list item itself to the child would put an <a> directly under the <ul>, which is the invalid list this component exists to stop.",
    },
    {
      name: "disabled",
      type: "boolean",
      default: "false",
      description:
        "Only meaningful with interactive: it applies aria-disabled and drops the affordance. The child still needs its own disabled if it is a button. A static row is never announced as disabled — there is no target to take out of the tab order.",
    },
    {
      name: "separated",
      type: "boolean",
      default: "false",
      description:
        "On ItemGroup. Rules between the rows instead of space between them, drawn as a border on every row after the first rather than as a node between them — a separator element inside a list is one more child that is not a list item, and it makes the caller compute index < length - 1 to place it.",
    },
    {
      name: "ItemMedia variant",
      type: '"default" | "icon"',
      default: '"default"',
      description:
        "icon draws the bordered square a bare glyph needs to stop reading as a stray mark; default draws nothing, which is right for everything that already knows its own shape — an Avatar, an AspectRatio, a Checkbox, a status dot.",
    },
  ],
  example: `<ItemGroup separated aria-label={t("members")}>\n  {people.map((person) => (\n    <Item key={person.id}>\n      <ItemMedia>\n        <Avatar name={person.name} src={person.avatar} size="small" />\n      </ItemMedia>\n      <ItemContent>\n        <ItemTitle>{person.name}</ItemTitle>\n        <ItemDescription>{person.email}</ItemDescription>\n      </ItemContent>\n      <ItemActions>\n        <Badge tone="success">{t("active")}</Badge>\n        <Button size="sm" variant="ghost" aria-label={t("actions")}>…</Button>\n      </ItemActions>\n    </Item>\n  ))}\n</ItemGroup>`,
};
