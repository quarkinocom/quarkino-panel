import { listFeatures, setFeatures, updateFeature } from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Feature = Row<"listFeatures", "features">;

const ROWS: [
  key: string,
  label: string,
  description: string,
  group: string,
  enabled: boolean,
  dependsOn?: string[],
][] = [
  ["auth", "Sign-in and accounts", "Sessions, passwords and roles.", "core", true],
  ["settings", "Settings", "What the instance is called and how it behaves.", "core", true],
  ["catalog", "Catalog", "Products, variants and prices.", "commerce", true],
  ["cart", "Cart", "What a customer is about to buy.", "commerce", true, ["catalog"]],
  ["shipping", "Shipping", "Zones, methods and prices.", "commerce", true],
  ["checkout", "Checkout", "Turns a cart into an order.", "commerce", true, ["cart", "shipping"]],
  ["coupons", "Coupons", "Codes that take something off.", "commerce", false, ["cart"]],
  ["reviews", "Reviews", "Ratings and comments on products.", "engagement", true],
  ["sms", "SMS", "Messages to phones, through a channel.", "notifications", false],
  ["realtime", "Live connections", "Pushes changes to open pages.", "platform", true],
];

const seed = (): Feature[] =>
  ROWS.map(([key, label, description, group, enabled, dependsOn = []]) => ({
    key,
    label,
    description,
    group,
    enabled,
    dependsOn,
    core: group === "core",
    dependents: ROWS.filter((row) => row[5]?.includes(key)).map((row) => row[0]),
    capability: null,
    public: group === "commerce",
  }));

export function featureAnswers(): FixtureAnswer[] {
  const features = seed();
  const find = (key: string) => features.find((one) => one.key === key);
  const groups = () =>
    [...new Set(features.flatMap(({ group }) => group ?? []))].map((key) => ({
      key,
      label: key[0]!.toUpperCase() + key.slice(1),
      labelKey: `feature.group.${key}`,
    }));
  const isOn = (key: string) => find(key)?.enabled === true;

  /** Why the server would not move it, or nothing when it did. */
  const move = (feature: Feature, enabled: boolean): [key: string, message: string] | null => {
    if (enabled) {
      const missing = (feature.dependsOn ?? []).filter((key) => !isOn(key));
      if (missing.length > 0) {
        return ["feature.missing_dependencies", `Enable these first: ${missing.join(", ")}.`];
      }
    } else {
      if (feature.core) return ["feature.core_cannot_disable", "A core feature stays on."];
      const using = (feature.dependents ?? []).filter(isOn);
      if (using.length > 0) {
        return ["feature.has_active_dependents", `Disable these first: ${using.join(", ")}.`];
      }
    }
    feature.enabled = enabled;
    return null;
  };

  return [
    [listFeatures, () => ok({ features: structuredClone(features), groups: groups() })],
    [
      updateFeature,
      ({ params, body }) => {
        const feature = find(params.key!);
        if (!feature) return refuse(404, "NOT_FOUND", "feature.not_found", "No such feature.");
        const refused = move(feature, body.enabled === true);
        return refused
          ? refuse(409, "CONFLICT", ...refused)
          : ok({ key: feature.key, enabled: feature.enabled });
      },
    ],
    [
      setFeatures,
      ({ body }) => {
        const wanted = Object.entries(body.features as Record<string, boolean>);
        // What others need goes on first and off last, as the list is written.
        const place = ([key]: [string, boolean]) => features.findIndex((one) => one.key === key);
        const ordered = [
          ...wanted.filter(([, on]) => on).toSorted((a, b) => place(a) - place(b)),
          ...wanted.filter(([, on]) => !on).toSorted((a, b) => place(b) - place(a)),
        ];
        const results = ordered.map(([key, enabled]) => {
          const feature = find(key);
          return feature && !move(feature, enabled)
            ? { key, ok: true, enabled }
            : { key, ok: false, error: "Conflicts with the current state." };
        });
        const failed = results.filter((one) => !one.ok).length;
        return ok({
          processed: results.length,
          succeeded: results.length - failed,
          failed,
          results,
        });
      },
    ],
  ];
}
