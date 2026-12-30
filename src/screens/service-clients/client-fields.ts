import type { FieldBindings } from "@/lib/pages/binding";

import { scopeChoices } from "./scopes";

export const RATE = { name: "ratePerMinute", rules: { min: 1, max: 60000 } };

/** What of a client can change, with the scopes it holds already among those it may have. */
export const editFields = (held: readonly string[]): FieldBindings => ({
  name: { name: "name", rules: { maxLength: 120 } },
  scopes: { name: "scopes", choices: scopeChoices(held) },
  ips: { name: "allowedIps" },
  rate: RATE,
  status: { name: "status", values: { active: "ACTIVE", disabled: "DISABLED" } },
});
