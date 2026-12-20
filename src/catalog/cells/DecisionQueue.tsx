"use client";

import * as React from "react";

import { sampleDecidedItems, sampleDecisionItems, sampleDecisionRefusal } from "@/catalog/fixtures";
import { DecisionQueue } from "@/components/ui/decision-queue";
import { defineOutcomes } from "@/components/ui/decision-queue-model";
import type { CatalogState } from "@/catalog/types";
import type { AppError } from "@/lib/api/app-error";
import { is, type CatalogRenderer } from "../cell-kit";

const FAILED_LOAD: AppError = { code: "INTERNAL", message: "", status: 500 };
const nothing = () => {};

type Item = (typeof sampleDecisionItems)[number] & { decided?: "approve" | "reject" };

function DecisionQueueCell({
  state,
  outcomeCount,
  t,
}: {
  state: CatalogState;
  outcomeCount: string;
  t: (key: string) => string;
}) {
  const two = defineOutcomes([
    { value: "approve", label: t("decision-approve"), tone: "accept", reason: "optional" },
    {
      value: "reject",
      label: t("decision-reject"),
      tone: "refuse",
      reason: "required",
      maxLength: 500,
    },
  ] as const);
  const three = defineOutcomes([
    ...two,
    { value: "escalate", label: t("decision-escalate"), tone: "neutral", reason: "required" },
  ] as const);

  // The live cell refuses the second item once, so pressing through it shows
  // the partial state: the failure listed first, with a retry that goes through.
  const [refused] = React.useState(() => new Set<string>());
  const decide = ({ itemId }: { itemId: string }, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (itemId === "request-1042" && !refused.has(itemId)) {
          refused.add(itemId);
          reject({
            code: "CONFLICT",
            message: sampleDecisionRefusal,
            status: 409,
          } satisfies AppError);
        } else resolve();
      }, 300);
      signal.addEventListener("abort", () => clearTimeout(timer));
    });

  const items: readonly Item[] | undefined = is(state, "loading")
    ? undefined
    : is(state, "empty")
      ? []
      : is(state, "confirmed")
        ? sampleDecidedItems
        : sampleDecisionItems;

  return (
    <DecisionQueue
      label={t("decision-queue-label")}
      items={items}
      error={is(state, "error") ? FAILED_LOAD : null}
      total={items?.length}
      outcomes={outcomeCount === "three" ? three : two}
      decide={decide}
      renderItem={(item) => (
        // Server text in whatever script it was written in, as a real screen would get it.
        <p dir="auto" className="text-theme-sm text-foreground-muted">
          {item.summary}
        </p>
      )}
      onReload={nothing}
    />
  );
}

export const decisionQueueCell: CatalogRenderer = ({ state, variant, t }) => (
  <DecisionQueueCell state={state} outcomeCount={variant.outcomes!} t={t} />
);
