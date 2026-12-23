import type { Body } from "@/lib/api/shapes";
import type { ConfirmDialogBinding, ListBinding, PageBinding, Reading } from "@/lib/pages/binding";

import { descriptionOf, everyFeature, groupOf, labelOf, type Feature } from "./features";
import { BulkDialog } from "./BulkDialog";
import { RefusedDialog } from "./RefusedDialog";

/** The server refuses these; the row says why instead of asking it. */
const held = (feature: Feature) => feature.core || feature.inUseBy.length > 0;

const list: ListBinding<Feature> = {
  kind: "list",
  ...everyFeature,
  rowId: (feature) => feature.key,
  rowName: (feature, { words }) => labelOf(feature.key, feature.label, words),
  searchText: (feature, { words }) =>
    [
      labelOf(feature.key, feature.label, words),
      feature.label,
      feature.key,
      descriptionOf(feature.key, feature.description, words) ?? "",
    ].join(" "),
  filters: {
    group: {
      key: "group",
      options: ({ words }, rows) =>
        [...new Set(rows.flatMap(({ group }) => group ?? []))]
          .toSorted()
          .map((group) => ({ value: group, label: groupOf(group, words) })),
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
        title: labelOf(feature.key, feature.label, words),
        subtitle: feature.core
          ? words("core")
          : descriptionOf(feature.key, feature.description, words),
      }),
    },
    key: { value: (feature) => feature.key },
    group: {
      value: ({ group, core }, { words }) =>
        group && { label: groupOf(group, words), tone: core ? "info" : "neutral" },
    },
    deps: {
      value: (feature, { words }) =>
        (feature.dependsOn ?? []).map((key) => ({
          label: labelOf(key, undefined, words),
          tone: "neutral" as const,
        })),
    },
    used: {
      value: (feature, { locale, words }) =>
        new Intl.ListFormat(locale).format(
          (feature.dependents ?? []).map((key) => labelOf(key, undefined, words)),
        ),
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
