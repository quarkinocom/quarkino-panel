import type { CatalogMeta } from "../types";

export const recordIdentityEntry: CatalogMeta = {
  name: "RecordIdentity",
  importPath: "@/components/ui/record-identity",
  sourcePath: "src/components/ui/record-identity.tsx",
  kind: "primitive",
  summary: "A record in a cell: something leading it, its name, and one line of context.",
  whenNotToUse:
    "In a list rather than a table, a row is Item — and the difference is not cosmetic: an Item is an <li> inside a group, it draws its own ground and padding, and its title wraps, because a row's identity is the whole point of the row. A cell truncates instead, because a hundred rows whose height follows the longest name is a list nobody can scan. Do not also set truncate on the column: DataTable implements that as white-space: nowrap on a wrapper, which folds both lines onto one and clips them with no ellipsis. And a picture on its own, with no name beside it, is an Avatar — this is the pairing.",
  keywords: [
    "identity cell",
    "avatar and name",
    "name and email",
    "who is this row",
    "primary and secondary line",
    "table cell person",
    "logo and title",
    "record name",
    "identity",
    "avatar",
    "name",
  ],
  skills: ["component-standards", "a11y-rtl", "ui", "responsive"],
  related: ["Item", "Avatar", "AspectRatio", "DataTable", "CopyableValue", "MissingValue"],
  variants: {},
  states: ["default", "minimal", "long", "overflow"],
  props: [
    {
      name: "primary",
      type: "React.ReactNode",
      required: true,
      description:
        "Which record this is — the record's own value, not a translated label. It truncates on one line, so pass `title` with it when it is a string.",
    },
    {
      name: "secondary",
      type: "React.ReactNode",
      description:
        "One line of context: an email, a role, a slug, an author, a date. Never the only place a fact appears.",
    },
    {
      name: "media",
      type: "React.ReactNode",
      description:
        "What leads the cell. A node rather than a src, so an Avatar keeps its initials fallback, an AspectRatio keeps a thumbnail's box and ItemMedia keeps the bordered tile a bare glyph needs. Nothing is reserved when it is absent — a column of empty squares is worse than a ragged one. An Avatar here is decorative by default, since `primary` already says who this is; its presence dot is still announced.",
    },
    {
      name: "title",
      type: "string",
      description:
        "The whole primary value, for the pointer and the accessibility tree, when the cell may clip it. Explicit rather than read off `primary`, which may be a node — the same bargain DataColumn.truncate strikes.",
    },
  ],
  example: `<RecordIdentity
  media={<Avatar name={row.name} src={row.avatar} size="small" />}
  primary={row.name}
  secondary={row.email}
  title={row.name}
/>`,
};
