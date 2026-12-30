"use client";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { saveOrderWorkflowTransition } from "@/lib/api/generated/quarkino-operations";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import {
  categoryChip,
  handlerHelp,
  handlerName,
  moveName,
  movesIn,
  nameIn,
  ISSUES_INVOICE,
  PHASES,
  phaseOf,
  stateName,
  statesIn,
  subjectOf,
  timerWords,
  type Workflow,
} from "./workflow";

/**
 * The order's path: every state as a chip in its category's tone, in the order an
 * order goes through them, then every move from one to another. A move opens its
 * form for whoever may change it.
 */
export function PathGraph({ record: workflow }: { record: Workflow }) {
  const { offered, reading, viewHref } = usePage();
  const { words } = reading;
  const states = statesIn(workflow);
  const moves = movesIn(workflow);
  const problems = workflow.problems ?? [];
  const editable = offered(saveOrderWorkflowTransition);
  /** The way to what a problem is about, for whoever may mend it. */
  const pointer = (detail: string | undefined) => {
    const about = editable ? subjectOf(detail, states, moves) : null;
    if (!about) return null;
    const isState = "state" in about;
    const { key } = isState ? about.state : about.move;
    const name = isState ? stateName(about.state, reading) : moveName(about.move, reading);
    return (
      <Link
        href={`${viewHref(isState ? "state" : "transition")}?${new URLSearchParams({ key })}`}
        className="font-medium underline underline-offset-4"
      >
        {words("point", { name })}
      </Link>
    );
  };
  return (
    <div className="flex flex-col gap-4">
      {problems.length > 0 && (
        <Alert
          variant="warning"
          title={words("problems", { count: problems.length })}
          message={
            <ul className="flex flex-col gap-1">
              {problems.map(({ code, detail, message }, index) => (
                <li key={index} className="flex flex-wrap items-center gap-x-2">
                  <span dir="auto">{message || detail || code}</span>
                  {pointer(detail)}
                </li>
              ))}
            </ul>
          }
        />
      )}
      {states.length === 0 ? (
        <EmptyState title={words("no-states")} action={null} />
      ) : (
        <ul aria-label={words("states-in-order")} className="flex flex-wrap gap-2">
          {states.map((state) => (
            <li key={state.key}>
              <StatusChip tone={categoryChip(state, reading)?.tone ?? "neutral"} size="md">
                {stateName(state, reading)}
              </StatusChip>
            </li>
          ))}
        </ul>
      )}
      {states.length > 0 && moves.length === 0 && (
        <p className="text-theme-sm text-foreground-muted">{words("no-moves")}</p>
      )}
      {moves.length > 0 && (
        <ul
          aria-label={words("moves-between")}
          className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3"
        >
          {moves.map((move) => {
            const path = words("path", {
              from: nameIn(states, move.fromKey, reading),
              to: nameIn(states, move.toKey, reading),
            });
            const about = [moveName(move, reading), timerWords(move, reading)]
              .filter(Boolean)
              .join(" · ");
            const inside = (
              <>
                <span className="text-foreground font-medium">{path}</span>
                <span className="text-foreground-muted">
                  {" · "}
                  <bdi>{about}</bdi>
                </span>
              </>
            );
            return (
              <li key={move.key} className="flex">
                {editable ? (
                  <Link
                    href={`${viewHref("transition")}?${new URLSearchParams({ key: move.key })}`}
                    className="rounded-control border-border bg-surface text-theme-sm hover:bg-surface-raised focus-visible:outline-ring w-full border px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {inside}
                  </Link>
                ) : (
                  <p className="rounded-control border-border bg-surface text-theme-sm w-full border px-3 py-2.5">
                    {inside}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** What the server says a move may name, in the order it happens. */
export function EffectList({ record: { effects } }: { record: Workflow }) {
  const { reading } = usePage();
  const { words } = reading;
  const known = effects
    .flatMap((effect) =>
      effect.key ? [{ ...effect, key: effect.key, phase: phaseOf(effect) }] : [],
    )
    .toSorted(
      (a, b) =>
        PHASES.findIndex((phase) => phase === a.phase) -
        PHASES.findIndex((phase) => phase === b.phase),
    );
  if (known.length === 0) return <EmptyState title={words("no-effects")} action={null} />;
  return (
    <BlockCard ruled>
      <CardContent>
        <ItemGroup separated>
          {known.map(({ key, description, kind, phase }) => {
            const help = handlerHelp(key, description, reading);
            return (
              <Item key={key} className="flex-wrap">
                <ItemContent className="min-w-40">
                  <ItemTitle>
                    <bdi>{handlerName(key, reading)}</bdi>
                  </ItemTitle>
                  {help && (
                    <ItemDescription>
                      <span dir="auto">{help}</span>
                    </ItemDescription>
                  )}
                  {key === ISSUES_INVOICE && (
                    <ItemDescription>{words("invoice-note")}</ItemDescription>
                  )}
                </ItemContent>
                <ItemActions>
                  {(phase ?? kind) && (
                    <Chips
                      chips={[
                        { label: phase ? words(`phase.${phase}`) : (kind ?? ""), tone: "neutral" },
                      ]}
                    />
                  )}
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
      </CardContent>
    </BlockCard>
  );
}
