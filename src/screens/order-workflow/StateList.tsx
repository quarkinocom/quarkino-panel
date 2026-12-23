"use client";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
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

import {
  categoryChip,
  flagChips,
  handlerHelp,
  handlerName,
  moveName,
  movesIn,
  nameIn,
  PHASES,
  phaseOf,
  stateName,
  statesIn,
  timerWords,
  whoChips,
  type Workflow,
} from "./workflow";

/** Every state, with the moves out of it, in the order an order goes through them. */
export function StateList({ record: workflow }: { record: Workflow }) {
  const { offered, reading, viewHref } = usePage();
  const { words } = reading;
  const states = statesIn(workflow);
  const moves = movesIn(workflow);
  const problems = workflow.problems ?? [];
  const editable = offered(saveOrderWorkflowTransition);
  return (
    <div className="flex flex-col gap-4">
      {problems.length > 0 && (
        <Alert
          variant="warning"
          title={words("problems", { count: problems.length })}
          message={
            <ul className="flex flex-col gap-1">
              {problems.map(({ code, detail }, index) => (
                <li key={index} dir="auto">
                  {detail || code}
                </li>
              ))}
            </ul>
          }
        />
      )}
      {states.length === 0 && <EmptyState title={words("no-states")} action={null} />}
      {states.map((state) => {
        const out = moves.filter(({ fromKey }) => fromKey === state.key);
        const category = categoryChip(state, reading);
        return (
          <Card key={state.key}>
            <CardHeader className="flex-wrap items-center justify-between">
              <CardTitle>
                <bdi>{stateName(state, reading)}</bdi>
              </CardTitle>
              <Chips chips={[...(category ? [category] : []), ...flagChips(state, reading)]} />
            </CardHeader>
            <CardContent>
              {out.length === 0 ? (
                <p className="text-theme-sm text-foreground-muted">{words("no-moves-out")}</p>
              ) : (
                <ItemGroup separated>
                  {out.map((move) => {
                    const name = <bdi>{moveName(move, reading)}</bdi>;
                    const timer = timerWords(move, reading);
                    return (
                      <Item key={move.key} className="flex-wrap">
                        <ItemContent className="min-w-40">
                          <ItemTitle>
                            {editable ? (
                              <Link
                                href={`${viewHref("transition")}?${new URLSearchParams({ key: move.key })}`}
                                className="focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                              >
                                {name}
                              </Link>
                            ) : (
                              name
                            )}
                          </ItemTitle>
                          <ItemDescription>
                            {[words("goes-to", { to: nameIn(states, move.toKey, reading) }), timer]
                              .filter(Boolean)
                              .join(" · ")}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Chips chips={whoChips(move, reading)} />
                        </ItemActions>
                      </Item>
                    );
                  })}
                </ItemGroup>
              )}
            </CardContent>
          </Card>
        );
      })}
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
    <Card>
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
    </Card>
  );
}
