import type { StatusTone } from "@/components/ui/status-chip";
import { setFeatures } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { ConfirmDialogBinding, ListBinding, PageBinding, Reading } from "@/lib/pages/binding";

import { descriptionOf, everyFeature, groupOf, labelOf, type Feature } from "./features";
import { BulkDialog } from "./BulkDialog";
import { RefusedDialog } from "./RefusedDialog";

/** The design's tint for a group: the core in the brand's, the shop in the information one. */
const toneOf = (group: string, core: boolean | undefined): StatusTone =>
  core || group === "core" ? "progress" : group === "commerce" ? "info" : "neutral";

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
  counts: [{ words: "count-total" }, { words: "count-on", filters: { state: "on" } }],
  // The ticked rows go to the same one write the dialog sends: every key with
  // the state asked for, each answered on its own.
  bulk: {
    operation: setFeatures,
    params: {},
    acts: { "switch-the-selected-on": "on", "switch-the-selected-off": "off" },
    most: 100,
    subject: "count-total",
    request: (action, ids) => ({
      body: {
        features: Object.fromEntries(ids.map((key) => [key, action === "on"])),
      } satisfies Body<"setFeatures">,
    }),
    results: (answer) =>
      (answer as Answer<"setFeatures">).results.map(({ key, ok, error }) => ({
        id: key,
        ok,
        ...(error !== undefined && { error }),
      })),
  },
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
        group && { label: groupOf(group, words), tone: toneOf(group, core) },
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
    "switch-off": {
      when: (feature: Feature) => feature.enabled && !held(feature),
      // A core feature, or one others need, is drawn on at full strength, and says why it stays.
      held: (feature: Feature, { words }: Reading) =>
        feature.enabled && held(feature) ? words(feature.core ? "core" : "needed") : null,
    },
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
