"use client";
import * as React from "react";

import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { asRules, kindOfRule, typesOf } from "./rules";
import { useRuleSummaries } from "./rules-field";
import type { Method } from "./shipping";

/** The rules of a method in their order, each with a line that says what it does. */
export function MethodRules({ record }: { record: Method }) {
  const { words } = usePage().reading;
  const rules = asRules(record.rules);
  const summaries = useRuleSummaries(rules);
  if (rules.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-rules")}</p>;
  }
  return (
    <ol className="flex flex-col gap-4">
      {rules.map(({ type }, index) => {
        const kind = kindOfRule(type);
        return (
          <li key={index} className="flex flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2">
              <bdi className="text-foreground font-medium">
                {kind ? words(`rule.${type}`) : type}
              </bdi>
              <Chips chips={[{ label: words(kind ?? "module-rule"), tone: "neutral" }]} />
            </span>
            <p className="text-theme-sm text-foreground-muted">{summaries[index]}</p>
          </li>
        );
      })}
    </ol>
  );
}

/** Beside the form: what each kind of rule is for, in plain words. */
export function RuleTypes() {
  const { reading, t } = usePage();
  const { words } = reading;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-theme-sm text-foreground-muted">
        {t("views.methodForm.side.rule-types.body")}
      </p>
      {(["gate", "price"] as const).map((kind) => (
        <div key={kind} className="flex flex-col gap-2">
          <p className="text-theme-sm text-foreground font-medium">{words(`kind-${kind}`)}</p>
          <ul className="flex flex-col gap-2">
            {typesOf(kind).map((type) => (
              <li key={type} className="text-theme-xs text-foreground-muted">
                <span className="text-foreground block">{words(`rule.${type}`)}</span>
                {words(`about.${type}`)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
