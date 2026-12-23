import type { Body } from "@/lib/api/shapes";
import type { ConfirmDialogBinding, ListBinding, PageBinding, Reading } from "@/lib/pages/binding";

import { everyFeature, type Feature } from "./features";
import { BulkDialog } from "./BulkDialog";
import { RefusedDialog } from "./RefusedDialog";

/** The server refuses these; the row says why instead of asking it. */
const held = (feature: Feature) => feature.core || feature.inUseBy.length > 0;

const list: ListBinding<Feature> = {
  kind: "list",
  ...everyFeature,
  rowId: (feature) => feature.key,
  rowName: (feature) => feature.label,
  counts: [{ words: "count-total" }, { words: "count-on", filters: { state: "on" } }],
  searchText: (feature) => `${feature.label} ${feature.key} ${feature.description ?? ""}`,
  filters: {
    group: {
      key: "group",
      options: (_reading, rows) =>
        [...new Set(rows.flatMap(({ group }) => group ?? []))]
          .toSorted()
          .map((group) => ({ value: group, label: group })),
      holds: (feature, group) => feature.group === group,
    },
    state: {
      key: "state",
      options: ({ words }: Reading) => [
        { value: "on", label: words("on") },
        { value: "off", label: words("off") },
      ],
      holds: (feature, state) => feature.enabled === (state === "on"),
    },
  },
  columns: {
    name: {
      value: (feature, { words }) => ({
        title: feature.label,
        subtitle: feature.core ? words("core") : feature.description,
      }),
    },
    key: { value: (feature) => feature.key },
    group: {
      value: ({ group, core }) => group && { label: group, tone: core ? "info" : "neutral" },
    },
    deps: {
      value: (feature) =>
        (feature.dependsOn ?? []).map((key) => ({ label: key, tone: "neutral" as const })),
    },
    used: {
      value: (feature, { locale }) => new Intl.ListFormat(locale).format(feature.dependents ?? []),
    },
    on: {
      value: (feature) => feature.enabled,
      toggle: { on: "switch-on", off: "switch-off" },
    },
  },
};

const turned = (enabled: boolean): ConfirmDialogBinding<Feature> => ({
  kind: "confirm",
  request: ({ key }) => ({ params: { key }, body: { enabled } satisfies Body<"updateFeature"> }),
});

export const binding: PageBinding = {
  views: { list },
  actions: {
    "switch-off": { when: (feature: Feature) => feature.enabled && !held(feature) },
    "switch-on": { when: (feature: Feature) => !feature.enabled },
    "why-can-t-it-go-off": { when: (feature: Feature) => feature.enabled && held(feature) },
  },
  dialogs: {
    disable: turned(false),
    enable: turned(true),
    refused: { kind: "custom", Component: RefusedDialog },
    bulk: { kind: "custom", Component: BulkDialog },
  },
};
