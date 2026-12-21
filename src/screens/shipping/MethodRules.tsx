"use client";
import * as React from "react";

import { CodeBlock } from "@/components/ui/code-block";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { GATES, kindOfRule, PRICES } from "./rules";
import type { Method } from "./shipping";

/** The rules of a method in their order. One a module added is named by its type alone. */
export function MethodRules({ record: { rules = [] } }: { record: Method }) {
  const { words } = usePage().reading;
  if (rules.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-rules")}</p>;
  }
  return (
    <ol className="flex flex-col gap-4">
      {rules.map(({ type, config }, index) => {
        const kind = kindOfRule(type);
        return (
          <li key={index} className="flex flex-col gap-2">
            <span className="flex flex-wrap items-center gap-2">
              <bdi className="text-foreground font-medium">
                {kind ? words(`rule.${type}`) : type}
              </bdi>
              {kind && <Chips chips={[{ label: words(kind), tone: "neutral" }]} />}
            </span>
            {config && Object.keys(config).length > 0 && (
              <CodeBlock
                code={JSON.stringify(config, null, 2)}
                label={words("rule-settings", { type })}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Beside the form, whose rules are written by hand: each type and what it takes. */
export function RuleTypes() {
  const { reading, t } = usePage();
  const { words } = reading;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-theme-sm text-foreground-muted">
        {t("views.methodForm.side.rule-types.body")}
      </p>
      {[["gate", GATES] as const, ["price", PRICES] as const].map(([kind, types]) => (
        <div key={kind} className="flex flex-col gap-2">
          <p className="text-theme-sm text-foreground font-medium">{words(kind)}</p>
          <ul className="flex flex-col gap-2">
            {Object.entries(types).map(([type, takes]) => (
              <li key={type} className="text-theme-xs text-foreground-muted">
                <span className="text-foreground">{words(`rule.${type}`)}</span>
                <bdi dir="ltr" className="block font-mono wrap-anywhere">
                  {type}
                </bdi>
                <bdi dir="ltr" className="block font-mono wrap-anywhere">
                  {takes.join(", ")}
                </bdi>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
