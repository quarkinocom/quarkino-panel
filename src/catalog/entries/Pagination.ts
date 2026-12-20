import type { CatalogMeta } from "../types";

export const paginationEntry: CatalogMeta = {
  name: "Pagination",
  importPath: "@/components/ui/pagination",
  sourcePath: "src/components/ui/pagination.tsx",
  kind: "primitive",
  summary: "Which page of a list you are on, and how you get to another one.",
  whenNotToUse:
    'Not beneath a DataTable — it draws its own pager, with the page-size select this one deliberately does not carry, and two pagers under one table is the defect rather than the feature. Not against an endpoint whose ListEndpoint declares pagination: "capped": five endpoints across the two specs take a limit and no page parameter at all, so there is no page 2 to offer and a pager there pages forever through the same rows while looking like it works. Not where the total is unknown — every variant needs a pageCount, and a cursor feed gets a load-more control rather than a number line that would have to invent one. Not a stepper: a row of numbers with one highlighted is also what a wizard looks like, and progress through stages is StatusSteps while sibling views are Tabs. And it does not choose the page size — that is a NativeSelect beside it. In a narrow box the numbered treatments reshape themselves rather than wrapping: the window drops its siblings first, keeping the first and last page, and then gives way to the compact readout. So a phone does not need a different variant — but on a coarse pointer the 44px targets reach the readout sooner, and a list somebody pages through by number there is better served by jump from the start.',
  keywords: [
    "pager",
    "page numbers",
    "next and previous page",
    "move through a long list",
    "jump to a page",
    "go to page",
    "page 3 of 48",
    "ellipsis pages",
    "pages",
    "paging",
  ],
  skills: ["component-standards", "a11y-rtl", "design-system", "ux", "responsive"],
  related: ["DataTable", "FilterBar", "EmptyState", "NativeSelect"],
  variants: {
    variant: ["pill", "underline", "compact", "jump"],
  },
  states: ["default", "hover", "focus-visible", "disabled", "minimal", "long"],
  props: [
    {
      name: "page",
      type: "number",
      required: true,
      description:
        "The page being shown. Clamped into range, so a query that outlived a filter cannot draw a row with no current page in it.",
    },
    {
      name: "pageCount",
      type: "number",
      required: true,
      description:
        "How many pages there are. pageCount(total, pageSize) from @/lib/api/list-query derives it, and is always at least one so an empty list still has a page 1.",
    },
    {
      name: "onPageChange",
      type: "(page: number) => void",
      required: true,
      description:
        "Called with a page in range. The control does not fetch and does not own a query — the same line DataTable draws, so one component runs against a backend, the fixtures and a catalogue cell without knowing the difference.",
    },
    {
      name: "variant",
      type: '"pill" | "underline" | "compact" | "jump"',
      default: '"pill"',
      description:
        "pill and underline draw the page numbers and differ in how loudly the current one is marked. Every control is 44px on a coarse pointer, drawn rather than invisible slop, because these targets are adjacent and slop on neighbours overlaps. compact is the arrows and a Page 12 of 48 readout, for more pages than a row of numbers can honestly hold. jump is compact whose readout opens into a page input, which is the only way to reach page 31 of 48 without pressing Next nineteen times.",
    },
    {
      name: "siblings",
      type: "number",
      default: "1",
      description:
        "Pages either side of the current one, in the numbered treatments. Raising it widens the row; the slot count stays constant as you page, so the bar does not change width under the pointer. It is the most the row draws: in less room it draws fewer, measured, before it wraps.",
    },
    {
      name: "boundaries",
      type: "number",
      default: "1",
      description:
        "Pages pinned at each end, so the first and last are always one click away. A gap that would hide exactly one page renders the page instead — an ellipsis standing in for a single number is the same width, cannot be clicked, and says less.",
    },
    {
      name: "busy",
      type: "boolean",
      default: "false",
      description:
        "A page is in flight. Every control disables, so a second click cannot ask for a third page while the second is still coming.",
    },
    {
      name: "label",
      type: "string",
      description:
        'The navigation\'s accessible name. Defaults to the translated "Pagination"; a screen with two pagers has to tell them apart itself.',
    },
  ],
  example: `<Pagination\n  variant="jump"\n  page={query.page}\n  pageCount={pageCount(result.total, result.pageSize)}\n  busy={isFetching}\n  onPageChange={(page) => onQueryChange(withPage(query, page))}\n/>`,
};
