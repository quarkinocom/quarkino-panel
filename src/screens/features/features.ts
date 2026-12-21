import { listFeatures } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { perAnswer } from "@/lib/pages/per-answer";

export type Feature = Row<"listFeatures", "features"> & {
  /** The dependents that are on: while there is one, the server keeps this on. */
  inUseBy: readonly string[];
};

/** Every feature there is, in the one answer the operation has. */
export const everyFeature = {
  operation: listFeatures,
  pick: perAnswer(({ features }: Answer<"listFeatures">): readonly Feature[] => {
    const on = new Set(features.filter(({ enabled }) => enabled).map(({ key }) => key));
    return features.map((feature) => ({
      ...feature,
      inUseBy: (feature.dependents ?? []).filter((key) => on.has(key)),
    }));
  }),
};
