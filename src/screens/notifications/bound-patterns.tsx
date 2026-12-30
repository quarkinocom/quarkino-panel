"use client";
import * as React from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { listNotificationChannelPatterns } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { Answer } from "@/lib/api/shapes";
import { formatLanguage, formatList } from "@/lib/format";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";
import { perAnswer } from "@/lib/pages/per-answer";
import { blocksOf } from "@/lib/pages/schema";

import { audienceChip, type Channel, type EventRow } from "./notifications";
import type { Pattern } from "./patterns";
import { useEvents } from "./useEvents";

type Answered = Answer<"listNotificationChannelPatterns">;

/** One of the two tables, whose columns and row actions are the config's. */
function PatternTable<Row>({
  block: id,
  source,
  columns,
  empty,
}: {
  block: "patterns" | "no-pattern";
  source: RowSource<Row>;
  columns: ColumnBindings<Row>;
  empty: string;
}) {
  const { config, reading, t } = usePage();
  const [query, setQuery] = React.useState(() => emptyListQuery());
  const rows = useRows(source as RowSource<unknown>, query);
  const block = blocksOf(config.views.channel!).find((one) => one.id === id);
  if (block?.type !== "table") return null;
  return (
    <PageTable
      source={source as RowSource<unknown>}
      columns={block.columns}
      card={block.card}
      bindings={columns as ColumnBindings<unknown>}
      rowActions={block.rowActions}
      label={t(block.title ?? "title")}
      rows={rows}
      query={query}
      onQueryChange={setQuery}
      empty={<EmptyState title={reading.words(empty)} action={null} />}
    />
  );
}

/** Which approved pattern each event goes as on this gateway. */
export function BoundPatterns({ record: channel }: { record: Channel }) {
  const { reading } = usePage();
  const { events } = useEvents();
  if (channel.kind !== "sms") return <NotHere />;
  const columns: ColumnBindings<Pattern> = {
    ev: {
      value: ({ eventKey }) => {
        const label = events?.find(({ key }) => key === eventKey)?.label;
        return { title: label ?? eventKey, subtitle: label && eventKey };
      },
    },
    aud: { value: ({ audience }) => audienceChip(audience, reading) },
    loc: { value: ({ locale }) => formatLanguage(locale, { locale: reading.locale }) },
    ref: { value: ({ patternRef }) => patternRef },
    p: {
      value: ({ params }) =>
        params.length === 0
          ? null
          : formatList(
              params.map(({ param, variable }) => reading.words("parameter", { param, variable })),
              { locale: reading.locale },
            ),
    },
  };
  return (
    <PatternTable<Pattern> block="patterns" source={BOUND} columns={columns} empty="no-patterns" />
  );
}

const BOUND: RowSource<Pattern> = {
  operation: listNotificationChannelPatterns,
  pick: (answer: Answered) => answer.patterns,
  rowId: ({ id }) => id,
  rowName: ({ eventKey, locale }) => `${eventKey} · ${locale}`,
};

/** An event sent as a pattern or not at all, that has none on this gateway. */
export interface Unbound {
  eventKey: string;
  label: string;
  variables: readonly string[];
  /** Whether its text route is on, and reaching nobody. */
  asked: boolean;
}

const unboundOf = (events: readonly EventRow[], patterns: readonly Pattern[]): Unbound[] =>
  events
    .filter(
      ({ key, smsForm }) =>
        smsForm === "pattern" && !patterns.some(({ eventKey }) => eventKey === key),
    )
    .map(({ key, label, variables, isEnabled, channels }) => ({
      eventKey: key,
      label,
      variables,
      asked:
        isEnabled &&
        channels.some((route) => route.channelKind === "sms" && route.isEnabled !== false),
    }));

const NO_EVENTS: readonly EventRow[] = [];

export function MissingPatterns({ record: channel }: { record: Channel }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const { events = NO_EVENTS } = useEvents();
  const source = React.useMemo<RowSource<Unbound>>(
    () => ({
      operation: listNotificationChannelPatterns,
      pick: perAnswer((answer: Answered) => unboundOf(events, answer.patterns)),
      rowId: ({ eventKey }) => eventKey,
      rowName: ({ label }) => label,
    }),
    [events],
  );
  if (channel.kind !== "sms") return null;
  return (
    <PatternTable<Unbound>
      block="no-pattern"
      source={source}
      columns={{
        ev: {
          value: ({ eventKey, label }) => ({
            title: label,
            subtitle:
              eventKey === "auth.new_device" ? `${eventKey} · ${words("once-a-day")}` : eventKey,
          }),
        },
        v: { value: ({ variables }) => formatList([...variables], { locale }) },
        on: {
          value: ({ asked }) =>
            asked
              ? { label: words("sms-route-on"), tone: "danger" }
              : { label: words("sms-route-off"), tone: "neutral" },
        },
      }}
      empty="every-event-has-one"
    />
  );
}

function NotHere() {
  const { words } = usePage().reading;
  return <p className="text-theme-sm text-foreground-muted">{words("patterns-not-here")}</p>;
}
