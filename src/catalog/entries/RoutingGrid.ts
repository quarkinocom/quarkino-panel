import type { CatalogMeta } from "../types";

export const routingGridEntry: CatalogMeta = {
  name: "RoutingGrid",
  importPath: "@/components/ui/routing-grid",
  sourcePath: "src/components/ui/routing-grid.tsx",
  kind: "composed",
  summary:
    "Things that happen against the places they can go, one cell one route, each saved on its own. A refused cell goes back to what the server still holds, is marked, and is listed with its reason and a retry.",
  whenNotToUse:
    "Not PermissionMatrix, which looks the same and is not: that grid hands over a role's whole capability list because its endpoint replaces the whole list, where a route saves cell by cell and a refused cell must show it failed while its neighbours saved. It holds on or off and nothing more: a route's audience, its provider binding or its template are the fork's screen. It fetches nothing and names no channel type or event; a backend that lists no events has its fork declare the rows.",
  keywords: [
    "notification routing",
    "subscriptions",
    "event channels",
    "routes",
    "notifications",
    "subscribe",
    "channels",
    "events",
    "webhook",
    "routing",
  ],
  skills: ["component-standards", "data-layer", "ux", "a11y-rtl", "operator-experience"],
  related: ["PermissionMatrix", "VerdictAction", "Checkbox", "Table"],
  variants: {
    columns: ["one", "several"],
  },
  states: ["default", "loading", "empty", "error", "partial"],
  undemonstrated: {
    partial:
      "Reached only by saving: some routes saved and one refused. The default cell refuses the new-device sign-in row once, so ticking it shows the cell back as it was, marked, and listed with the reason and a retry; tests/components/routing-grid.test.tsx holds it.",
  },
  props: [
    {
      name: "rows",
      type: "readonly RouteRow[] | undefined",
      description:
        "Things that happen, `undefined` while loading. Quarkino lists its events; a backend that lists none has its fork declare them.",
    },
    {
      name: "columns",
      type: "readonly RouteColumn[] | undefined",
      description:
        "Where they can go: channels, or kinds of channel. One column is a real shape, not a lesser one.",
    },
    {
      name: "routes",
      type: "readonly { row, column }[]",
      description: "The routes the server holds as on.",
    },
    {
      name: "setRoute",
      type: "({ row, column, on }, signal) => Promise<unknown>",
      description:
        "Saves one cell. The fork's adapter makes it a subscription, a toggle or a removal, and the caller's `routes` follow once it resolves.",
    },
    {
      name: "emptyAction",
      type: "ReactNode",
      description: "The next step when there is nowhere to route to yet. Required.",
    },
    { name: "error", type: "AppError | null", description: "The grid itself failed to load." },
    { name: "onReload", type: "() => void", description: "The retry after an error." },
    { name: "label", type: "string", description: "The grid's caption and region name." },
  ],
  example: `<RoutingGrid
  label={t("routing")}
  rows={events}
  columns={channels}
  routes={routes}
  setRoute={({ row, column, on }, signal) => adapter.route(row, column, on, signal)}
  onReload={() => query.refetch()}
  emptyAction={<Button asChild><Link href="/channels/new">{t("add-channel")}</Link></Button>}
/>`,
};
