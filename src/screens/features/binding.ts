import type { StatusTone } from "@/components/ui/status-chip";
import { setFeatures } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { ConfirmDialogBinding, ListBinding, PageBinding, Reading } from "@/lib/pages/binding";

import { ACCOUNTS, everyFeature, isAssistant, type Feature } from "./features";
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
  rowName: ({ label }) => label,
  searchText: ({ label, key, description }) => [label, key, description ?? ""].join(" "),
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
      options: (_reading, rows) =>
        [...new Map(rows.flatMap(({ group, groupLabel }) => (group ? [[group, groupLabel]] : [])))]
          .toSorted(([a], [b]) => a!.localeCompare(b!, "en"))
          .map(([value, label]) => ({ value: value!, label: label! })),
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
      value: ({ group, groupLabel, core }) =>
        group && { label: groupLabel, tone: toneOf(group, core) },
    },
    deps: {
      value: ({ dependsOn, nameOf }) =>
        (dependsOn ?? []).map((key) => ({
          label: nameOf(key),
          tone: "neutral" as const,
        })),
    },
    used: {
      value: ({ dependents, nameOf }, { locale }) =>
        new Intl.ListFormat(locale).format((dependents ?? []).map(nameOf)),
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
  movesMenu: true,
  views: { list },
  actions: {
    "switch-off": {
      when: (feature: Feature) => feature.enabled && !held(feature),
      // A core feature, or one others need, is drawn on at full strength, and says why it stays.
      held: (feature: Feature, { words }: Reading) =>
        feature.enabled && held(feature) ? words(feature.core ? "core" : "needed") : null,
    },
    "switch-on": { when: (feature: Feature) => !feature.enabled },
    "assistant-s-model-vendors": {
      when: isAssistant,
      href: ({ key }: Feature) => ACCOUNTS[key] ?? null,
    },
    "where-its-account-is-entered": {
      when: (feature: Feature) => feature.key in ACCOUNTS && !isAssistant(feature),
      href: ({ key }: Feature) => ACCOUNTS[key] ?? null,
    },
    "why-can-t-it-go-off": { when: (feature: Feature) => feature.enabled && held(feature) },
  },
  dialogs: {
    disable: turned(false),
    enable: turned(true),
    refused: { kind: "custom", Component: RefusedDialog },
    bulk: { kind: "custom", Component: BulkDialog },
  },
};
