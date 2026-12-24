import type { CatalogMeta } from "../types";

export const listShellEntry: CatalogMeta = {
  name: "ListShell",
  importPath: "@/components/ui/list-shell",
  sourcePath: "src/components/ui/list-shell.tsx",
  kind: "layout",
  fullWidth: true,
  summary:
    "The anatomy every page of records shares: trail, heading, actions, scope strip, and the five states.",
  whenNotToUse:
    "For anything that is not a page of records — a form, a report, a single record, which is DetailShell. And never as a wrapper that hides DataTable: the table's paging, sorting, selection and column preferences stay the table's, and a shell reaching into them is how a fork ends up with two tables. It also owns no query. FilterBar edits one, useListQueryUrl puts it in the URL and SavedViews stores it; a shell that took query and onQueryChange would be the fourth writer of a value three components already share.",
  keywords: [
    "list",
    "index",
    "records",
    "page",
    "shell",
    "header",
    "toolbar",
    "scope",
    "tabs",
    "layout",
    "above the table",
    "queue",
  ],
  skills: [
    "component-standards",
    "ux",
    "operator-experience",
    "interface-design",
    "responsive",
    "a11y-rtl",
    "i18n",
  ],
  related: ["DetailShell", "DataTable", "FilterBar", "SummaryStrip", "SavedViews", "Section"],
  variants: {},
  states: ["default", "loading", "empty", "zero", "error", "minimal", "long"],
  props: [
    {
      name: "status",
      type: '"loading" | "ready" | "empty" | "no-matches" | "error"',
      required: true,
      description:
        'Section\'s five states with the one a list screen gets wrong split in two: empty is there are no records, no-matches is the query matched none of them. isFiltered(query) is the single line that tells them apart, and a shell taking one empty would leave every fork to write it — or not, which is the Nothing here yet on a filtered list. loading is the screen\'s first load and never a refetch: a list that has rows and is fetching page two is ready, because DataTable owns that state and a shell returning to a skeleton would take the filter bar away from an operator mid-typing. partial is deliberately absent — the only thing that can be partial here is a scope whose count did not arrive, and that is already answered by omitting the count. In the matrix below the two read under the catalogue\'s own names for them: empty is the state named empty, and no-matches is the one named zero — "No records yet" against "the query ran and counted none", which is the distinction those two state names have always carried.',
    },
    {
      name: "title",
      type: "ReactNode",
      required: true,
      description:
        "What the list is called, already translated. Rendered as the page's h1, and the scope strip is labelled by it — so the tab list is announced with the page's own name rather than a word this base invented.",
    },
    {
      name: "icon",
      type: "ReactNode",
      description:
        "A glyph beside the title, usually the one the navigation used to get here. Drawn inline at the heading's size and not in a tile: a card around one glyph is a box rather than a group, and the accent on this page belongs to the primary action. Decorative, so it is hidden from the accessibility tree rather than naming the page twice.",
    },
    {
      name: "description",
      type: "ReactNode",
      description:
        "The line that says what the list is for, where the title cannot. Capped at a readable measure and allowed to break, because a Persian description is routinely longer than its English source.",
    },
    {
      name: "meta",
      type: "ReactNode",
      description:
        "The figures under the description — how many there are, and how many of them want something — as the caller's sentence, muted and in tabular figures. Only totals the server gives: a count made from the page of rows on screen is wrong the moment there is a second page.",
    },
    {
      name: "menu",
      type: "ReactNode",
      description:
        "Drawn beside the title rather than with actions: a phone's ⋯, which belongs on the title's line and not alone under the description.",
    },
    {
      name: "breadcrumb",
      type: "BreadcrumbCrumb[]",
      description:
        "Breadcrumb's own type, passed straight through rather than mapped. DetailShell declares a DetailCrumb and loses the per-crumb icon, the collapse and the siblings menu on the way; a second name for one thing is what this repo has invented four times.",
    },
    {
      name: "primaryAction",
      type: "ReactNode",
      description:
        "The one action the page exists to offer, alone at the inline end. A prop of its own rather than the last child of actions, because that is the finding: a row of four undifferentiated buttons has no primary action, and the structure is what stops one being assembled by accident. Capability-filtered by the caller — client RBAC is UX and the caller holds the session.",
    },
    {
      name: "actions",
      type: "ReactNode",
      description:
        "Everything else the page can do — a slot rather than a list of props, because one screen has four controls and another has one. Grouped tight and set off from the primary action by a wider gap.",
    },
    {
      name: "scopes",
      type: "readonly ListScope[]",
      description:
        "The subsets this list is read in: { id, label, count?, origin? }. A count renders when there is one and is omitted when there is not, never a zero standing in for an unknown — measured, zero of one product's 73 paginated list operations and zero of the other's 56 carry a per-scope tally, and the only bucket-counting endpoint in either spec is a storefront facet, a second request with no admin equivalent. A count a caller does have is formatted for the reader's locale through NumberValue, so five figures read as 12K to the eye and in full to a screen reader. Omit the prop and no strip is drawn.",
    },
    {
      name: "scopes[].origin",
      type: '"operator" | "query"',
      default: '"operator"',
      description:
        "A scope the operator chose against one the query created — the search results tab that exists only while a search is active. It is declared rather than inferred because it decides three things: query-borne scopes always render last whatever order the array is in, so a tab appearing mid-typing cannot shove the others sideways under the pointer; they carry a glyph and a spoken line saying why they are there, which is what the old panel drew identically to everything else; and their selection is a function of the query rather than a stored value, so clearing the search removes the tab and deselects it in the same render.",
    },
    {
      name: "scope",
      type: "string",
      description:
        "Which scope is showing. Controlled, with no URL of its own — the convention DataTable, FilterBar and SavedViews share, because this has to render in a catalogue cell where there is no route to write to. DetailShell owns its ?tab= because nothing else needs to know it; a list's scope decides what is fetched, so the caller holds it either way. A scope naming none of the declared ones throws in development and falls back to the first in production, which is Section's bargain for a missing empty.",
    },
    {
      name: "empty",
      type: "ReactNode",
      description:
        "There are no records at all, so the node here is the one that creates the first. Section will not invent it: a region told it is empty and given no way forward throws in development.",
    },
    {
      name: "noMatches",
      type: "ReactNode",
      description:
        "The query matched nothing, so the node here is the one that widens it — clearing the filters, not creating a record. The same Section state, a different answer.",
    },
  ],
  example: `const [query, setQuery] = useListQueryUrl({ pageSize: 25 });
const [scope, setScope] = React.useState("all");

// A scope is a filter on the wire and never one in the panel: ListQuery is
// what isFiltered, clearedQuery and SavedViews all read, and a scope inside it
// would make an empty trash read as filtered-to-empty and Clear all a way to
// change lists. So it is merged in here, at the last moment.
const { data, error, isPending } = useList(endpoint, withFilter(query, "status", scope));

<ListShell
  status={
    isPending ? "loading"
    : error ? "error"
    : data?.items.length ? "ready"
    : isFiltered(query) ? "no-matches"
    : "empty"
  }
  icon={<Inbox />}
  title={t("title")}
  description={t("description")}
  breadcrumb={[{ key: "home", label: t("home"), href: "/" }, { key: "records", label: t("title") }]}
  actions={<Button variant="outline" onClick={exportAll}>{t("export")}</Button>}
  primaryAction={<Button onClick={create}>{t("new")}</Button>}
  scopes={[
    { id: "all", label: t("scope.all"), count: data?.total },
    { id: "trash", label: t("scope.trash") },
    ...(query.search ? [{ id: "search", label: t("scope.search"), origin: "query" as const }] : []),
  ]}
  scope={query.search ? "search" : scope}
  onScopeChange={setScope}
  empty={<EmptyState title={t("empty")} action={<Button onClick={create}>{t("new")}</Button>} />}
  noMatches={<EmptyState title={t("noMatches")} action={<Button variant="outline" onClick={() => setQuery(clearedQuery(query))}>{t("clearFilters")}</Button>} />}
  errorMessage={error?.message}
  onRetry={refetch}
>
  <FilterBar filters={filters} endpoint={endpoint} query={query} onQueryChange={setQuery} />
  <DataTable columns={columns} endpoint={endpoint} query={query} onQueryChange={setQuery} result={data} />
</ListShell>`,
};
