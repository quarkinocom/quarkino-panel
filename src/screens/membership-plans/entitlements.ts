import { listMembershipPlanEntitlements } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { ChoiceSource, Reading, RecordSource } from "@/lib/pages/binding";
import type { PageIconName } from "@/lib/pages/icons";

export type Entitlement = Answer<"listMembershipPlanEntitlements">["entitlements"][number];

/** What the core declares, by its key: the name the panel gives it, and its picture. */
const KNOWN: Readonly<Record<string, PageIconName>> = {
  "content.read": "fileText",
  "content.early_access": "clock",
  "media.download": "download",
  "album.download": "download",
  "catalog.view": "bag",
  "fulfilment.free_shipping": "truck",
  "fulfilment.priority_handling": "truck",
};

export const iconOf = (key: string): PageIconName => KNOWN[key] ?? "key";

/** The answer has no label, so one the panel does not know is called by its key. */
export const unlockName = (key: string, { words }: Reading): string =>
  key in KNOWN ? words(`unlock.${key.replaceAll(".", "_")}`) : key;

export const declared: RecordSource<readonly Entitlement[]> = {
  operation: listMembershipPlanEntitlements,
  pick: (answer: Answer<"listMembershipPlanEntitlements">) => answer.entitlements,
};

/** The entitlements are declared by the server, and a plan naming another is refused. */
export const entitlements: ChoiceSource = {
  operation: listMembershipPlanEntitlements,
  pick: (answer: Answer<"listMembershipPlanEntitlements">) => answer.entitlements,
  choice: ({ key }: Entitlement, _page, _about, reading) => ({
    value: key,
    label: unlockName(key, reading),
  }),
};
