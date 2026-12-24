import type { CatalogMeta } from "../types";

export const detailShellEntry: CatalogMeta = {
  name: "DetailShell",
  importPath: "@/components/ui/detail-shell",
  sourcePath: "src/components/ui/detail-shell.tsx",
  kind: "layout",
  fullWidth: true,
  summary: "The anatomy every record page shares: header, actions, tabs, metadata.",
  whenNotToUse:
    "For a page that is one thing — a settings form, a report. Tabs over a single aspect ask the operator to look for a second one that is not there.",
  keywords: ["detail", "record", "page", "shell", "tabs", "header", "metadata", "layout"],
  skills: ["component-standards", "ux", "operator-experience", "responsive", "a11y-rtl"],
  related: ["Tabs", "StatusChip", "ErrorState", "DataTable"],
  variants: {},
  states: ["default", "loading", "error", "empty", "disabled", "minimal", "long"],
  props: [
    {
      name: "status",
      type: '"loading" | "ready" | "error" | "not-found" | "forbidden"',
      required: true,
      description:
        "Handled at the shell, never per tab: a record that failed to load has no aspects to show, and four tabs each wording their own error is four wordings.",
    },
    {
      name: "tabs",
      type: "DetailTab[]",
      required: true,
      description:
        "Each id goes in the URL, so a tab is linkable and survives a reload. Selection uses replace, not push — a tab is not a place to walk back through.",
    },
    {
      name: "links",
      type: "DetailLink[]",
      description:
        "Other pages drawn after the tabs, on the same line, as links with an arrow. Outside the tab list on purpose: a tab shows something here, a link goes somewhere else, and a link inside a tablist is a role it may not own. The caller leaves out any page the person could not open.",
    },
    {
      name: "breadcrumb",
      type: "DetailCrumb[]",
      description:
        "Real links, so the browser restores the list's scroll on the way back. Give the list crumb the list's own query with listHref and its filters come back too.",
    },
    {
      name: "actions",
      type: "ReactNode",
      description:
        "Capability-filtered by the caller, because client RBAC is UX and the caller holds the session. Destructive ones use ConfirmDialog.",
    },
    {
      name: "chips",
      type: "ReactNode",
      description:
        "The record's other chips, on the title's line after state, as filled pills: every chip sits beside the title rather than in the subtitle.",
    },
    {
      name: "menu",
      type: "ReactNode",
      description:
        "Drawn beside the title rather than with actions: a phone's ⋯ menu, which belongs on the title's line.",
    },
    {
      name: "metadata",
      type: "ReactNode",
      description:
        "Facts about the record rather than its content. Becomes a block above the tabs on a phone rather than a squeezed sidebar.",
    },
    {
      name: "tabParam",
      type: "string",
      default: '"tab"',
      description: "A prop, because two shells on one page would otherwise fight over ?tab=.",
    },
  ],
  example: `<DetailShell\n  status={status}\n  title={record.name}\n  state={{ tone: "success", label: t("status.active") }}\n  breadcrumb={[{ label: t("home"), href: "/" }, { label: t("records"), href: listHref("/records", query) }, { label: record.name }]}\n  tabs={tabs}\n  metadata={<RecordFacts record={record} />}\n/>`,
};
