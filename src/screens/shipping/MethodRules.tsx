"use client";
import * as React from "react";

import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { asRules, offeredTypes, typeName, typeOf } from "./rules";
import { RuleHeading, useRuleSummaries, useRuleTypes, useRuleWords } from "./rules-field";
import { useCarrierQuotes, useShopCurrency } from "./lists";
import type { MethodPage } from "./shipping";

/**
 * The rules of a method in their order, each with a line that says what it does
 * and the fee after it, as the server works it out for a sample parcel.
 */
export function MethodRules({ record }: { record: MethodPage }) {
  const { money, words } = usePage().reading;
  // The sample is worth so much of the shop's own currency, and so are the fees.
  const { code: shop } = useShopCurrency();
  const { rules: steps, sample } = record.rulesPreview;
  const priced = shop !== null && steps.some(({ feeAfterMinor }) => feeAfterMinor !== null);
  const rules = asRules(record.rules);
  const described = useRuleTypes();
  const summaries = useRuleSummaries(rules);
  if (rules.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-rules")}</p>;
  }
  if (described.loading) return <SkeletonText lines={rules.length} />;
  return (
    <div className="flex flex-col gap-4">
      {described.failed && (
        <p className="text-theme-sm text-foreground-muted">{words("rule-types-failed")}</p>
      )}
      <ol className="flex flex-col gap-4">
        {rules.map((rule, index) => {
          const step = steps.find((one) => one.index === index);
          return (
            <li key={index} className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <RuleHeading rule={rule} type={typeOf(described.types ?? [], rule.type)} />
                {step?.replacesRunningFee && (
                  <Chips chips={[{ label: words("undoes"), tone: "warning" }]} />
                )}
              </span>
              <p className="text-theme-sm text-foreground-muted">{summaries[index]}</p>
              {priced && step && step.feeAfterMinor !== null && (
                <p className="text-theme-sm text-foreground">
                  {words("fee-after", { amount: money(step.feeAfterMinor, shop) })}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {priced && (
        <p className="text-theme-sm text-foreground-muted">
          {words("sample", {
            quantity: sample.quantity,
            weight: sample.weightGrams / 1000,
            value: money(sample.subtotalMinor, shop),
          })}
        </p>
      )}
    </div>
  );
}

/** Beside the form: what each kind of rule is for, in plain words. */
export function RuleTypes() {
  const { reading, t } = usePage();
  const { words } = reading;
  const has = useRuleWords();
  const described = useRuleTypes();
  const types = described.types ?? [];
  const quotes = useCarrierQuotes();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-theme-sm text-foreground-muted">
        {t("views.methodForm.side.rule-types.body")}
      </p>
      {described.loading && <Skeleton className="h-24 w-full" />}
      {described.failed && (
        <p className="text-theme-sm text-foreground-muted">{words("rule-types-failed")}</p>
      )}
      {(["gate", "rate"] as const).map((kind) => {
        const offered = offeredTypes(types, kind, quotes);
        if (offered.length === 0) return null;
        return (
          <div key={kind} className="flex flex-col gap-2">
            <p className="text-theme-sm text-foreground font-medium">
              {words(`kind-${kind === "gate" ? "gate" : "price"}`)}
            </p>
            <ul className="flex flex-col gap-2">
              {offered.map((one) => (
                <li key={one.type} className="text-theme-xs text-foreground-muted">
                  <span className="text-foreground block">
                    {typeName(one, one.type, reading, has)}
                  </span>
                  {has.has(`about.${one.type}`) && words(`about.${one.type}`)}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
