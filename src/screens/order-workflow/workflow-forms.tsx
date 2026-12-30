"use client";
import { useSearchParams } from "next/navigation";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  getOrderWorkflow,
  saveOrderWorkflowState,
  saveOrderWorkflowTransition,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { FormValues } from "@/lib/forms/types";
import { formatNumber } from "@/lib/format";
import type { FieldBindings, Refusal } from "@/lib/pages/binding";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { PageForm } from "@/lib/pages/lazy-page-form";
import type { FormGroup } from "@/lib/pages/PageForm";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { config } from "./config";
import type { Changed } from "./refused-dialogs";
import { MOVE_GROUPS, moveBindings, STATE_GROUPS, stateBindings } from "./form-fields";
import {
  ISSUES_INVOICE,
  categoryOf,
  movesIn,
  stateName,
  statesIn,
  type Move,
  type SentMove,
  type SentState,
  type State,
  type Workflow,
} from "./workflow";

const SOURCE = { operation: getOrderWorkflow };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const listed = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);

/** Something the workflow just read already says is wrong, on the field it is about. */
const wrong = (field: string, message: string): AppError => ({
  code: "VALIDATION_FAILED",
  message,
  status: 422,
  fields: { [field]: message },
});

/** The workflow a form is about to change a part of, or what stands in its place. */
function WithWorkflow({
  operation,
  children,
}: {
  operation: Operation;
  children: (
    workflow: Workflow,
    key: string | null,
    round: string,
    again: () => void,
  ) => React.ReactNode;
}) {
  const { offered, reading } = usePage();
  const { session } = useSession();
  const { record, error, refetch } = useRecord<Workflow>(SOURCE);
  // Reading it again on purpose starts the form over, on the workflow as it is now.
  const [round, setRound] = React.useState(0);
  const key = useSearchParams().get("key");
  // Nobody signed in is not somebody refused: the page guard deals with them.
  if (session && !offered(operation)) return <ErrorState kind="forbidden" />;
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={6} />
    );
  }
  return (
    children(record, key, `${key ?? ""}:${round}`, () => {
      void refetch().then(() => setRound((now) => now + 1));
    }) ?? <ErrorState kind="not-found" message={reading.words("not-there")} />
  );
}
function WorkflowForm({
  view,
  groups,
  bindings,
  initial,
  editing,
  workflow,
  again,
  onSave,
}: {
  view: "state" | "transition";
  groups: readonly FormGroup[];
  bindings: FieldBindings;
  initial: FormValues;
  editing: boolean;
  workflow: Workflow;
  again: () => void;
  onSave: (values: FormValues) => Promise<unknown>;
}) {
  const { t, tools, reading } = usePage();
  const { refetch } = useRecord<Workflow>(SOURCE);
  // The version this form opened on: what is read behind it does not change what it holds.
  const [read] = React.useState(workflow.version);
  const drawn = config.views[view]!;
  if (drawn.kind !== "custom" || !drawn.submit) return null;
  return (
    <PageForm
      groups={groups.map((group) => ({
        ...group,
        title: group.title && t(group.title),
        description: group.description && t(group.description),
      }))}
      bindings={bindings}
      initial={initial}
      editing={editing}
      submitLabel={t(drawn.submit.label)}
      successMessage={t(drawn.submit.toast ?? drawn.submit.label)}
      saveBar={{ onCancel: () => tools.go("graph") }}
      onSubmit={async (values) => {
        // The last save stands and the server warns nobody, so what is there is read first.
        const { data } = await refetch();
        const now = (data as Workflow | undefined)?.version;
        if (now !== undefined && now !== read) {
          tools.open("changed", { read, now, again } satisfies Changed);
          throw {
            code: "CONFLICT",
            status: 409,
            message: reading.words("changed-form"),
          } satisfies AppError;
        }
        try {
          await onSave(values);
        } catch (error) {
          if (isAppError(error) && error.key === "order_workflow.draft_move_required")
            tools.open("draftMove", { error, record: null } satisfies Refusal);
          throw error;
        }
        tools.go("graph");
      }}
    />
  );
}

/** A state, new or one that is there: a save puts back all of it. */
function StateFields({
  workflow,
  state,
  again,
}: {
  workflow: Workflow;
  state: State | undefined;
  again: () => void;
}) {
  const { perform, reading } = usePage();
  const { words, locale } = reading;
  const moves = movesIn(workflow);
  const count = (end: "fromKey" | "toKey") =>
    formatNumber(moves.filter((move) => move[end] === state?.key).length, { locale });
  return (
    <PageColumns
      main={
        <WorkflowForm
          view="state"
          workflow={workflow}
          again={again}
          groups={STATE_GROUPS}
          bindings={stateBindings}
          editing={state !== undefined}
          initial={state ? { ...state, category: categoryOf(state) } : { customerVisible: true }}
          onSave={(values) => {
            const key = state?.key ?? text(values.key);
            if (!state && statesIn(workflow).some((one) => one.key === key))
              throw wrong("key", words("key-taken"));
            const body: SentState = {
              key,
              name: text(values.name),
              category: values.category as SentState["category"],
              paid: values.paid === true,
              fulfilled: values.fulfilled === true,
              stockCommitted: values.stockCommitted === true,
              isTerminal: values.isTerminal === true,
              isInitial: values.isInitial === true,
              isEntry: values.isEntry === true,
              customerVisible: values.customerVisible === true,
              // What the form does not ask would otherwise go back to its default.
              // A shipped name's key goes with the name: kept, a renamed state
              // would still be called by the shipped word, to customers too.
              ...(state?.nameKey !== undefined && {
                nameKey: text(values.name) === state.name ? state.nameKey : null,
              }),
              ...(state?.sortOrder !== undefined && { sortOrder: state.sortOrder }),
            };
            return perform(saveOrderWorkflowState, { body });
          }}
        />
      }
      side={
        state ? (
          <Card>
            <CardHeader>
              <CardTitle>{words("used-title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <FactList
                items={[
                  {
                    id: "in",
                    label: words("moves-in"),
                    value: count("toKey"),
                    missingReason: words("no-moves"),
                  },
                  {
                    id: "out",
                    label: words("moves-out"),
                    value: count("fromKey"),
                    missingReason: words("no-moves"),
                  },
                ]}
              />
            </CardContent>
          </Card>
        ) : (
          <Alert variant="info" title={words("state-note-title")} message={words("state-note")} />
        )
      }
    />
  );
}

export function StateForm() {
  return (
    <WithWorkflow operation={saveOrderWorkflowState}>
      {(workflow, key, round, again) => {
        const state = statesIn(workflow).find((one) => one.key === key);
        return key && !state ? null : (
          <StateFields key={round} workflow={workflow} state={state} again={again} />
        );
      }}
    </WithWorkflow>
  );
}

function MoveFields({
  workflow,
  move,
  again,
}: {
  workflow: Workflow;
  move: Move | undefined;
  again: () => void;
}) {
  const { perform, reading } = usePage();
  const { words } = reading;
  const states = statesIn(workflow).map((state) => ({
    value: state.key,
    label: stateName(state, reading),
  }));
  const notes = [
    ["meaning-title", "meaning-note"],
    ["drafts-title", "drafts-note"],
  ] as const;
  const invoices = workflow.effects.some(({ key }) => key === ISSUES_INVOICE);
  return (
    <PageColumns
      main={
        <WorkflowForm
          view="transition"
          workflow={workflow}
          again={again}
          groups={MOVE_GROUPS}
          bindings={moveBindings(workflow, states, reading)}
          editing={move !== undefined}
          initial={move ? { ...move } : { allowAdmin: true, sortOrder: 0 }}
          onSave={(values) => {
            const key = move?.key ?? text(values.key);
            if (!move && movesIn(workflow).some((one) => one.key === key))
              throw wrong("key", words("key-taken"));
            const minutes = Number(values.autoAfterMinutes);
            const body: SentMove = {
              key,
              label: text(values.label),
              fromKey: text(values.fromKey),
              toKey: text(values.toKey),
              allowAdmin: values.allowAdmin === true,
              allowCustomer: values.allowCustomer === true,
              requiredCapability: text(values.requiredCapability) || null,
              autoAfterMinutes: minutes > 0 ? minutes : null,
              guardKeys: listed(values.guardKeys),
              preEffectKeys: listed(values.preEffectKeys),
              effectKeys: listed(values.effectKeys),
              postEffectKeys: listed(values.postEffectKeys),
              sortOrder: Number(values.sortOrder) || 0,
            };
            return perform(saveOrderWorkflowTransition, { body });
          }}
        />
      }
      side={
        <>
          {notes.map(([title, body]) => (
            <Alert key={title} variant="info" title={words(title)} message={words(body)} />
          ))}
          {invoices && (
            <Alert
              variant="info"
              title={words("invoice-title")}
              message={
                <>
                  <p>{words("invoice-note")}</p>
                  <p className="mt-2">{words("invoice-order")}</p>
                </>
              }
            />
          )}
        </>
      }
    />
  );
}

export function MoveForm() {
  return (
    <WithWorkflow operation={saveOrderWorkflowTransition}>
      {(workflow, key, round, again) => {
        const move = movesIn(workflow).find((one) => one.key === key);
        return key && !move ? null : (
          <MoveFields key={round} workflow={workflow} move={move} again={again} />
        );
      }}
    </WithWorkflow>
  );
}
