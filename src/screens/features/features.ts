import { listFeatures } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { perAnswer } from "@/lib/pages/per-answer";

export type Feature = Row<"listFeatures", "features"> & {
  /** The dependents that are on: while there is one, the server keeps this on. */
  inUseBy: readonly string[];
  /** The group's name, and any feature's by its key, as the server words them. */
  groupLabel: string;
  nameOf: (key: string) => string;
};

/** Every feature there is, in the one answer the operation has. */
export const everyFeature = {
  operation: listFeatures,
  pick: perAnswer(({ features, groups }: Answer<"listFeatures">): readonly Feature[] => {
    const names = new Map(features.map(({ key, label }) => [key, label]));
    const groupNames = new Map(groups.map(({ key, label }) => [key, label]));
    const nameOf = (key: string) => names.get(key) ?? key;
    const on = new Set(features.filter(({ enabled }) => enabled).map(({ key }) => key));
    return features.map((feature) => ({
      ...feature,
      inUseBy: (feature.dependents ?? []).filter((key) => on.has(key)),
      groupLabel: groupNames.get(feature.group ?? "") ?? feature.group ?? "",
      nameOf,
    }));
  }),
};
