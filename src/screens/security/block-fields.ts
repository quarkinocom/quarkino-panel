import { listSensitiveActions } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBindings, Reading } from "@/lib/pages/binding";

import { isV6, networkOf, sizeOf, TARGET } from "./address";
import { EVERY_ACTION, sensitiveLabel } from "./security";

const text = (value: unknown) => String(value ?? "").trim();

type Sensitive = Pick<Answer<"listSensitiveActions">["actions"][number], "key" | "label">;

const EVERY: Sensitive = { key: EVERY_ACTION, label: EVERY_ACTION };
export const blockFields: FieldBindings = {
  cidr: {
    name: "target",
    errors: ["address", "cidr"],
    rules: { minLength: 3, maxLength: 49, pattern: TARGET },
  },
  network: {
    name: "onlyThis",
    when: (values) => isV6(text(values.target)),
  },
  action: {
    name: "action",
    choices: {
      operation: listSensitiveActions,
      pick: ({ actions }: Answer<"listSensitiveActions">) => [EVERY, ...actions],
      choice: ({ key, label }: Sensitive, _page, _about, { words }) => ({
        value: key,
        label: key === EVERY_ACTION ? words("every-action") : sensitiveLabel(key, label, words),
      }),
    },
  },
  expiresAt: { name: "expiresAt" },
  reason: { name: "reason", rules: { maxLength: 500 } },
  note: { name: "note", rules: { maxLength: 1000 } },
};

export const freshBlock = (target: string): FormValues => ({
  target,
  action: EVERY_ACTION,
});

/** What is really asked for: an IPv6 address stands for its network unless it was told not to. */
export function targetIn(values: FormValues): string {
  const target = text(values.target);
  return (isV6(target) && values.onlyThis !== true && networkOf(target)) || target;
}

export function blockBody(values: FormValues): Body<"createIpBlock"> {
  const target = targetIn(values);
  return {
    ...(target.includes("/") ? { cidr: target } : { address: target }),
    action: text(values.action) || EVERY_ACTION,
    expiresAt: String(values.expiresAt),
    reason: text(values.reason),
    note: text(values.note) || null,
  };
}

/** How far what was typed reaches, said before it is sent. */
export function reachOf(values: FormValues, { words }: Reading): string | null {
  const target = targetIn(values);
  const count = sizeOf(target);
  if (count !== null) return words("covers", { range: target, count });
  return target.includes(":") && target.includes("/")
    ? words("covers-network", { range: target })
    : null;
}
