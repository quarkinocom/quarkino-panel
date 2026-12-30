"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Heading } from "@/components/ui/heading-level";
import {
  getNotificationEvent,
  listNotificationChannels,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { Answer } from "@/lib/api/shapes";
import { ActionButtons } from "@/lib/pages/actions";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";
import { perAnswer } from "@/lib/pages/per-answer";
import { blocksOf } from "@/lib/pages/schema";

import { useProviderName } from "./providers";
import {
  ADD_STEP,
  ORDER_STEPS,
  routeName,
  routesOf,
  stepColumns,
  stepName,
  TEST_ROUTE,
  type Channel,
  type NotificationEvent,
  type Route,
  type Step,
} from "./notifications";

const NONE: readonly Channel[] = [];

/** Every kind and audience the event has a route for, each with its steps in order. */
export function Routes({ record: event }: { record: NotificationEvent }) {
  const { reading } = usePage();
  const read = useRecord<readonly Channel[]>({
    operation: listNotificationChannels,
    pick: (answer: Answer<"listNotificationChannels">) => answer.channels,
  });
  const channels = read.record ?? NONE;
  const providerName = useProviderName();
  const routes = routesOf(event, channels, reading);

  if (routes.length === 0) {
    const { words } = reading;
    return (
      <EmptyState title={words("no-routes")} description={words("no-routes-body")} action={null} />
    );
  }
  return (
    <div className="flex flex-col gap-8">
      {routes.map((route) => (
        <RouteSteps
          key={`${route.kind}:${route.audience}`}
          route={route}
          channels={channels}
          providerName={providerName}
          // Said only once the channels are read: before that, none is not known.
          unserved={
            read.record !== undefined &&
            !channels.some((channel) => channel.kind === route.kind && channel.isActive)
          }
        />
      ))}
    </div>
  );
}

function RouteSteps({
  route,
  channels,
  providerName,
  unserved,
}: {
  route: Route;
  channels: readonly Channel[];
  providerName: (type: string) => string;
  /** No active channel of the route's kind exists, so nothing goes out on it. */
  unserved: boolean;
}) {
  const { config, reading } = usePage();
  const [query, setQuery] = React.useState(() => emptyListQuery());
  const { kind, audience } = route;
  const name = routeName(route, reading);

  const source = React.useMemo(
    () =>
      ({
        operation: getNotificationEvent,
        pick: perAnswer(
          (event: NotificationEvent) =>
            routesOf(event, channels, reading).find(
              (one) => one.kind === kind && one.audience === audience,
            )?.steps ?? [],
        ),
        rowId: (step) => `${step.stepId ?? step.number}`,
        rowName: stepName,
      }) satisfies RowSource<Step>,
    [audience, channels, kind, reading],
  );
  const rows = useRows(source as RowSource<unknown>, query);
  const bindings: ColumnBindings<Step> = {
    ...stepColumns,
    ch: {
      value: ({ channelName, channelType }) => ({
        title: channelName,
        subtitle: channelType && providerName(channelType),
      }),
    },
  };

  const block = blocksOf(config.views.event!).find(({ id }) => id === "routes");
  if (block?.type !== "table") return null;

  const movable = route.steps.length > 1 && route.steps.every(({ stepId }) => stepId !== undefined);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading className="text-foreground font-semibold">{name}</Heading>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButtons
            actions={[
              ...(route.steps.some(({ isEnabled }) => isEnabled) ? [TEST_ROUTE] : []),
              ...(movable ? [ORDER_STEPS] : []),
              ADD_STEP,
            ]}
            subject={{ record: route, name }}
          />
        </div>
      </div>
      {unserved && (
        <Alert
          variant="warning"
          title={reading.words("no-channel-of-kind", { kind: reading.words(`kind.${kind}`) })}
          message={reading.words("no-channel-of-kind-body")}
        />
      )}
      <PageTable
        source={source as RowSource<unknown>}
        columns={block.columns}
        bindings={bindings as ColumnBindings<unknown>}
        rowActions={block.rowActions}
        label={name}
        rows={rows}
        query={query}
        onQueryChange={setQuery}
        empty={
          <EmptyState
            title={reading.words("no-steps")}
            description={reading.words("no-steps-body")}
            action={null}
          />
        }
      />
    </div>
  );
}
