"use client";
import { useTranslations } from "next-intl";

import { BulkActionBar } from "@/components/ui/bulk-actions";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  summariseBulk,
  type BulkAction,
  type BulkAsk,
  type BulkRecordResult,
} from "@/lib/api/bulk";

import type { BulkBinding } from "./binding";
import { useChoices } from "./choices";
import { usePage, useRecord } from "./PageProvider";
import type { PageAction } from "./schema";

/** The rows that are ticked, by id, with what each is called. */
export type Ticked = ReadonlyMap<string, string>;

const isResults = (value: unknown): value is { results: BulkRecordResult[] } =>
  typeof value === "object" && value !== null && "results" in value && Array.isArray(value.results);

/** Ids of this many at a time: the server takes no more in one request. */
export function batches<Id>(ids: readonly Id[], most: number): Id[][] {
  const out: Id[][] = [];
  for (let at = 0; at < ids.length; at += most) out.push(ids.slice(at, at + most));
  return out;
}

/** What can be done to the ticked rows, and what came of it row by row. */
/** What a dialog opened over several rows is about. */
export interface ChosenRows {
  ids: readonly string[];
}

export function PageBulk({
  acts = [],
  binding,
  ticked,
  onTicked,
  onPage,
}: {
  acts?: readonly PageAction[];
  binding: BulkBinding;
  ticked: Ticked;
  onTicked: (ids: ReadonlySet<string>) => void;
  /** The ids of the rows in front of the operator. */
  onPage: readonly string[];
}) {
  const { perform, reading, t, tools } = usePage();
  const tBulk = useTranslations("bulk");
  const toast = useToast();
  const { offered } = binding;
  const { record: allowed } = useRecord<{ actions: { action: string; label?: string }[] }>(
    ticked.size > 0 && offered ? { operation: offered, params: () => binding.params } : undefined,
  );
  const allows = (action: string) =>
    !offered || allowed?.actions.some((one) => one.action === action) === true;

  // The options of what the acts ask for, read once there is something ticked.
  const first = ticked.keys().next().value;
  const sources = Object.entries(binding.asks ?? {}).flatMap(([act, asks]) =>
    asks.flatMap((ask) =>
      ask.choices && ticked.size > 0 && (!ask.ofFirst || first !== undefined)
        ? [
            {
              id: `${act}.${ask.key}`,
              choices: ask.ofFirst
                ? { ...ask.choices, params: () => ({ ...binding.params, id: first! }) }
                : ask.choices,
            },
          ]
        : [],
    ),
  );
  const { byId, pending } = useChoices(sources);

  const actions = acts.flatMap((act): BulkAction[] => {
    const action = binding.acts[act.id];
    if (!action || !allows(action)) return [];
    const warning = binding.warns?.[act.id];
    const asks = (binding.asks?.[act.id] ?? []).map((ask): BulkAsk => ({
      key: ask.key,
      label: reading.words(ask.label),
      help: ask.help && reading.words(ask.help),
      kind: ask.kind ?? "select",
      options: [...(ask.options?.(reading) ?? []), ...(byId[`${act.id}.${ask.key}`] ?? [])],
      loading: ask.choices !== undefined && pending,
      optional: ask.optional,
    }));
    return [
      {
        action,
        label:
          (binding.namedByServer && allowed?.actions.find((one) => one.action === action)?.label) ||
          t(act.label),
        destructive: act.tone === "danger",
        // One that waits for a value has nothing to rehearse before it is given.
        ...(binding.rehearses && asks.every(({ optional }) => optional)
          ? { supportsDryRun: true }
          : {}),
        ...(warning
          ? { warning: { body: reading.words(warning.body), typed: warning.typed } }
          : {}),
        ...(asks.length ? { asks } : {}),
      },
    ];
  });

  return (
    <BulkActionBar
      count={ticked.size}
      countOnPage={onPage.filter((id) => ticked.has(id)).length}
      actions={actions}
      subject={(count) => reading.words(binding.subject, { count })}
      onClear={() => onTicked(new Set())}
      onRun={async ({ action }, { params, dryRun }) => {
        const act = Object.keys(binding.acts).find((id) => binding.acts[id] === action);
        const dialog = act && binding.opens?.[act];
        if (dialog) {
          tools.open(dialog, { ids: [...ticked.keys()] } satisfies ChosenRows);
          return null;
        }
        const results: BulkRecordResult[] = [];
        for (const ids of batches([...ticked.keys()], binding.most)) {
          try {
            const request = binding.request?.(action, ids, params) ?? {
              body: { action, ids, ...(params ? { params } : {}), ...(dryRun ? { dryRun } : {}) },
            };
            const answer = await perform(binding.operation, {
              ...request,
              params: { ...binding.params, ...request.params },
            });
            if (binding.results) results.push(...binding.results(answer));
            else if (isResults(answer)) results.push(...answer.results);
          } catch (error) {
            if (!isAppError(error)) throw error;
            toast({ title: error.message, variant: "error", requestId: error.requestId });
            results.push(...ids.map((id) => ({ id, ok: false, error: error.message })));
          }
        }
        if (!dryRun) {
          // The ones that failed are what is left to do. Without any, the bar is
          // gone and has nowhere to say so. A rehearsal leaves them all.
          const left = results.flatMap(({ id, ok }) => (ok ? [] : [id]));
          if (left.length === 0)
            toast({ title: tBulk("succeeded", { count: results.length }), variant: "success" });
          onTicked(new Set(left));
        }
        const names = [...ticked.values()];
        return summariseBulk(
          action,
          results.map((one) => {
            const name = ticked.get(one.id);
            const alone = name && names.filter((other) => other === name).length === 1;
            return { ...one, id: alone ? name : one.id };
          }),
          dryRun,
        );
      }}
    />
  );
}
