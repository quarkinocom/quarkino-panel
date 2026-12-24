import type { CatalogMeta } from "../types";

export const dataTableEntry: CatalogMeta = {
  name: "DataTable",
  importPath: "@/components/ui/data-table",
  sourcePath: "src/components/ui/data-table.tsx",
  kind: "composed",
  summary: "A page of records from a server, with server-driven sorting and paging.",
  whenNotToUse:
    "For a fixed set of rows that fits on one screen — a Table and its cells is the whole answer, and a pager over eleven rows is furniture. And `expansion` is for comparing children across parents: which parent has one in this state, which has none. One parent's children examined closely is a DetailShell — a record page has room for the whole child list, its own paging and its own actions, and a panel between two rows has none of the three. More than one level of nesting is a TreeView; this is one.",
  keywords: [
    "table",
    "list",
    "records",
    "pagination",
    "sorting",
    "grid",
    "server-side",
    "paging",
    "expand",
    "expandable row",
    "nested table",
    "child records",
    "disclosure",
    "drill down",
  ],
  skills: [
    "data-layer",
    "component-standards",
    "performance-budget",
    "a11y-rtl",
    "ux",
    "responsive",
  ],
  related: [
    "Table",
    "EmptyState",
    "ErrorState",
    "StatusChip",
    "BulkActionBar",
    "DetailShell",
    "TreeView",
    "Section",
  ],
  variants: { selection: ["off", "on"], expansion: ["off", "on"] },
  states: ["default", "loading", "empty", "zero", "error", "minimal", "long", "overflow"],
  props: [
    {
      name: "columns",
      type: "readonly DataColumn<T>[]",
      required: true,
      description:
        "Declared as data with a stable identity — module scope, or useMemo on the translator. An array rebuilt inline gives every row a new prop identity.",
    },
    {
      name: "columns[].defaultHidden",
      type: "boolean",
      description:
        "The column arrives switched off and an operator turns it on once, through the visibility menu. The answer to a support code that was in every row of every screen: a value of a record is a column, and the defect was never that there was nowhere to put it — it was that everybody saw it always. It requires columnPreferences and throws in development without it, because a column nothing can turn back on is worse than one shown too often. Undecided and decided-to-show are different: hidden: undefined lets this apply, hidden: [] overrides it, and the menu writes the complete list on its first toggle.",
    },
    {
      name: "card",
      type: "DataTableCard",
      description:
        "Which columns a phone's card is made of, by id: title, sub, chips, meta and the one figure at the end. Below md the table is a list of cards; without this, each card carries every shown column under its own heading.",
    },
    {
      name: "header",
      type: "ReactNode",
      description:
        "Inside the table's card, above its rows: what the table is called and what narrows it. With it or footer the table, its pager and its empty and error states are one card, as a board draws a table in a page of blocks; without both it is the bare frame a list page puts under its own toolbar.",
    },
    {
      name: "footer",
      type: "ReactNode",
      description:
        "Inside the card, under the rows and the pager: the link that adds one more. Left out while the table is empty, whose own state offers the same.",
    },
    {
      name: "viewportRows",
      type: "number",
      default: "14",
      description:
        "How tall the window is, in rows, once the page passes 100 and virtualisation engages. Expansion survives it, and that was measured rather than assumed: over 4,000 rows at 44px with four open holding 896px of panel, the uniform-height window put Record 2000 where Record 1979 belongs — a constant displacement of the open panels' height at every scroll position, not a drift that accumulates — while 894px of scroll range appeared and disappeared as those rows entered and left the window, so the scrollbar thumb changed size mid-drag. data-table-window.ts carries the panels through the arithmetic instead. The one thing it cannot know is a panel that has never been rendered: it counts as zero until it is, which opening a row cannot reach but a restored set of open rows can.",
    },
    {
      name: "endpoint",
      type: "ListEndpoint",
      required: true,
      description:
        "Where sortability actually comes from. A column asks; this decides. No `sortable` list means the endpoint does not sort and no header offers to.",
    },
    {
      name: "query",
      type: "ListQuery",
      required: true,
      description:
        "The query that produced the result. Owned by the caller, so one table serves the real backend, the fixtures and a catalogue cell alike.",
    },
    {
      name: "onQueryChange",
      type: "(query: ListQuery) => void",
      required: true,
      description: "Sorting and paging are requests, not local state. Nothing is sorted here.",
    },
    {
      name: "empty",
      type: "ReactNode",
      required: true,
      description:
        "No records at all. Required, and an EmptyState will not compile without the action that would make one.",
    },
    {
      name: "emptyFiltered",
      type: "ReactNode",
      description:
        "No records matching this query — a different fact with a different next step. The table picks by reading the query.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "Rendered as a visually hidden <caption>, which names the table for a screen reader.",
    },
    {
      name: "expansion",
      type: "DataTableExpansion<T>",
      description:
        "Turns on the disclosure column: a row that opens into its children, drawn as a table of their own, in a row directly beneath it. Controlled, and a Set rather than one id — several are open at once, because comparing children across parents is what this is for; a caller who wants accordion behaviour restricts the set on the way in with onChange={(next) => setOpen(new Set([...next].slice(-1)))}. Omit the prop and the table has no disclosure column and pays nothing for the possibility.",
    },
    {
      name: "expansion.render",
      type: "(row: T, id: string) => ReactNode",
      description:
        "What an open row discloses — the caller's, because only the caller knows what a child record is or which of its fields identify it. Its five states come from Section, which carries them already with aria-busy and the 200 ms threshold on the skeleton; a second five-state machine inside the table would give the panel a different personality on every screen that used it. Needs a stable identity for the reason `columns` does: rows are memoised.",
    },
    {
      name: "expansion.expandable",
      type: "(id: string, row: T) => boolean",
      description:
        "A record with nothing under it gets no control at all — the rule `selectable` follows, because a disclosure that opens an empty box is a promise the row could not keep. The predicate wins over the open set, so a restored view naming a record that has since lost its children draws no panel rather than an empty one.",
    },
  ],
  example: `const columns = React.useMemo(() => makeColumns(t), [t]);\nconst { data, error, isFetching, refetch } = useList<Row>("records", path, endpoint, query);\n\n<DataTable\n  columns={columns}\n  endpoint={endpoint}\n  query={query}\n  onQueryChange={setQuery}\n  result={data}\n  error={error}\n  loading={isFetching}\n  rowKey={(row) => row.id}\n  label={t("records")}\n  empty={<EmptyState title={t("none")} action={<Button>{t("create")}</Button>} />}\n  expansion={{ expanded, onChange: setExpanded, render: renderChildren }}\n/>\n\n// The panel is the caller\'s, and its five states are Section\'s.\nconst renderChildren = React.useCallback(\n  (row: Row) => (\n    <Section\n      status={statusOf(row)}\n      skeleton={<ChildSkeleton />}\n      errorMessage={childError?.message}\n      onRetry={refetchChildren}\n      empty={<EmptyState title={t("no-children")} action={<Button>{t("add")}</Button>} />}\n    >\n      <ChildTable rows={childrenOf(row)} />\n    </Section>\n  ),\n  [t],\n);`,
};
