"use client";

import { CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusSteps, type StatusStep } from "@/components/ui/status-steps";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { getOrderWorkflow } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { Reading, RecordSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { statesIn, type State } from "../order-workflow/workflow";
import { moment, stateChip, type Order } from "./orders";

const WORKFLOW: RecordSource<Answer<"getOrderWorkflow">> = { operation: getOrderWorkflow };

/** The categories an order leaves its path for: it stops there rather than going on. */
const ENDS = new Set(["CANCELLED", "REFUNDED"]);

const nameOf = (state: State, reading: Reading) => {
  const { label } = stateChip(state.key, reading);
  return label === state.key ? state.name || state.key : label;
};

/**
 * The owner's path, in the workflow's order, with when the order reached each
 * state, as its events say. An order that left the path, cancelled or refunded,
 * shows the states it went through and then the one it stopped at. A draft has a
 * page of its own, and a state the workflow no longer has, no path.
 */
export function stepsOf(
  workflow: Pick<Answer<"getOrderWorkflow">, "states">,
  order: Pick<Order, "status" | "events">,
  reading: Reading,
): { steps: StatusStep[]; current: string } | null {
  const states = statesIn(workflow as Answer<"getOrderWorkflow">);
  const at = states.find(({ key }) => key === order.status);
  if (!at || at.isEntry) return null;
  const reached = new Map<string, string>();
  for (const { type, createdAt } of order.events ?? []) reached.set(type, createdAt);
  const step = (state: State): StatusStep => ({
    id: state.key,
    label: nameOf(state, reading),
    description: moment(reached.get(state.key), reading) ?? undefined,
  });
  const path = states.filter(({ isEntry, category }) => !isEntry && !ENDS.has(category ?? ""));
  if (path.includes(at)) return { steps: path.map(step), current: at.key };
  const last = path.findLastIndex(({ key }) => reached.has(key));
  return {
    steps: [
      ...path.slice(0, last + 1).map((state) => ({ ...step(state), state: "done" as const })),
      { ...step(at), state: at.category === "CANCELLED" ? "failed" : "current" },
    ],
    current: at.key,
  };
}

/** Where the order is on its owner's path. Nothing where the path cannot be read. */
export function OrderSteps({ record }: { record: Order }) {
  const { offered, reading } = usePage();
  // Six states side by side leave a phone a word each: there they stand one under another.
  const narrow = useIsMobile();
  const { record: workflow, isLoading } = useRecord(
    offered(getOrderWorkflow) ? WORKFLOW : undefined,
  );
  if (isLoading) return <Skeleton className="rounded-item h-12 w-full" />;
  const drawn = workflow && stepsOf(workflow, record, reading);
  if (!drawn) return null;
  return (
    <BlockCard>
      <CardContent>
        <StatusSteps
          {...drawn}
          orientation={narrow ? "vertical" : "horizontal"}
          label={reading.words("steps")}
        />
      </CardContent>
    </BlockCard>
  );
}
