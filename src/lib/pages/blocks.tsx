"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FactList } from "@/components/ui/fact-list";
import { Heading, HeadingLevelProvider, useHeadingLevel } from "@/components/ui/heading-level";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { errorKindOf, type AppError } from "@/lib/api/app-error";
import { emptyListQuery } from "@/lib/api/list-query";
import { cn } from "@/lib/cn";
import type { FormValues } from "@/lib/forms/types";

import { ActionButton, ActionButtons } from "./actions";
import type {
  BlockBinding,
  CalloutBlockBinding,
  CellValue,
  Chip,
  Fact,
  FormBlockBinding,
  ListBlockBinding,
  RecordSource,
  TableBlockBinding,
  TimelineBlockBinding,
} from "./binding";
import { Cell, Chips } from "./cells";
import { useChoices } from "./choices";
import { PageIcon } from "./icons";
import { PageForm } from "./lazy-page-form";
import { usePage, useRecord, type Subject } from "./PageProvider";
import { PageTable, useRows } from "./PageTable";
import type { PageAction, PageBlock, PageConfig, PageFact } from "./schema";

type BlockOf<T extends PageBlock["type"]> = Extract<PageBlock, { type: T }>;

export const TABLE_ROWS = 10;

/** A read that failed: what it said, and a retry where one could help. */
export function ReadFailure({ error, onRetry }: { error: AppError; onRetry: () => void }) {
  const kind = errorKindOf(error);
  if (kind === "switched-off") return <ErrorState kind="switched-off" />;
  if (kind === "forbidden") return <ErrorState kind="forbidden" message={error.message} />;
  if (kind === "not-found") return <ErrorState kind="not-found" message={error.message} />;
  return <ErrorState message={error.message} requestId={error.requestId} onRetry={onRetry} />;
}

/**
 * One block, caught. An answer in a shape nobody expected throws while it is
 * drawn, and without this it would take the whole page along. A class, because
 * React has no hook for it.
 */
class BlockBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** The title, the buttons and the note every block has, around what it shows. */
function BlockFrame({
  block,
  subject,
  children,
}: {
  block: PageBlock;
  subject: Subject;
  children: React.ReactNode;
}) {
  const { t } = usePage();
  const tPages = useTranslations("pages");
  const headed = block.title !== undefined || Boolean(block.actions?.length);
  const body = (
    <BlockBoundary
      fallback={<ErrorState title={tPages("unreadable")} message={tPages("unreadable-body")} />}
    >
      {children}
    </BlockBoundary>
  );
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {headed && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {block.title && (
            <Heading className="text-foreground text-lg font-semibold">{t(block.title)}</Heading>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <ActionButtons actions={block.actions} subject={subject} />
          </div>
        </div>
      )}
      {/* One level deeper only under a title: a block without one has drawn no
          heading, and its cards would start a level too low. */}
      {block.title ? <HeadingLevelProvider level="nested">{body}</HeadingLevelProvider> : body}
      {block.note && (
        <p className="text-theme-sm text-foreground-muted leading-prose">{t(block.note)}</p>
      )}
    </div>
  );
}

/** Hands a block its record: the page's own, or one it asks for itself. */
function WithRecord({
  source,
  subject,
  quiet = false,
  children,
}: {
  source: RecordSource<unknown> | undefined;
  subject: Subject;
  /** Draws nothing until there is a record: a note nobody is waiting for. */
  quiet?: boolean;
  children: (record: unknown) => React.ReactNode;
}) {
  const asked = useRecord(source);
  if (!source) return children(subject.record);
  if (quiet && asked.data === undefined) return null;
  if (asked.data === undefined && asked.error) {
    return <ReadFailure error={asked.error} onRetry={() => void asked.refetch()} />;
  }
  if (asked.data === undefined) return <SkeletonText lines={3} />;
  return children(asked.record);
}

/**
 * A table block is one card, as the boards draw it: its title and what narrows
 * it inside the card's head, the link that adds one more at its foot.
 */
function TableBlock({
  block,
  binding,
  empty,
  subject,
}: {
  block: BlockOf<"table">;
  binding: TableBlockBinding<unknown>;
  empty: React.ReactNode;
  subject: Subject;
}) {
  const { t } = usePage();
  const tPages = useTranslations("pages");
  const level = useHeadingLevel();
  const [query, setQuery] = React.useState(() => emptyListQuery(TABLE_ROWS));
  const rows = useRows(binding, query);
  const foot = block.foot ? block.actions?.find((action) => action.id === block.foot) : undefined;
  const others = block.actions?.filter((action) => action !== foot);
  const header =
    block.title || others?.length ? (
      <>
        {block.title && (
          <Heading level={level} className="text-theme-sm text-foreground font-semibold">
            {t(block.title)}
          </Heading>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <ActionButtons actions={others} subject={subject} />
        </div>
      </>
    ) : undefined;
  const body = (
    <PageTable
      source={binding}
      columns={block.columns}
      card={block.card}
      bindings={binding.columns}
      rowActions={block.rowActions}
      label={t(block.title ?? "title")}
      rows={rows}
      query={query}
      onQueryChange={setQuery}
      empty={empty}
      header={header}
      footer={foot && <ActionButton action={foot} subject={subject} look="link" />}
    />
  );
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <BlockBoundary
        fallback={<ErrorState title={tPages("unreadable")} message={tPages("unreadable-body")} />}
      >
        {/* The rows' own headings sit under the card's title. */}
        <HeadingLevelProvider level="nested">{body}</HeadingLevelProvider>
      </BlockBoundary>
      {block.note && (
        <p className="text-theme-sm text-foreground-muted leading-prose">{t(block.note)}</p>
      )}
    </div>
  );
}

function TimelineBlock({
  block,
  binding,
  empty,
}: {
  block: BlockOf<"timeline">;
  binding: TimelineBlockBinding<unknown>;
  empty: React.ReactNode;
}) {
  const { t, reading } = usePage();
  const tPages = useTranslations("pages");
  const [query, setQuery] = React.useState(() => emptyListQuery(TABLE_ROWS));
  const rows = useRows(binding, query);

  // Drawn as a one-column table, which is what gives it its pages, its
  // loading and its refusals without a second copy of them.
  const columns = React.useMemo(
    () => [
      {
        id: "event",
        header: tPages("event"),
        rowHeader: true,
        cell: (row: unknown) => {
          const entry = binding.entry(row, reading);
          return <Cell kind="title" value={{ title: entry.title, subtitle: entry.detail }} />;
        },
      },
      {
        id: "at",
        header: tPages("when"),
        cell: (row: unknown) => <RelativeTime value={binding.entry(row, reading).at} />,
      },
    ],
    [binding, reading, tPages],
  );

  return (
    <DataTable<unknown>
      columns={columns}
      endpoint={rows.endpoint}
      query={query}
      onQueryChange={setQuery}
      result={rows.result}
      error={rows.result ? null : rows.error}
      loading={rows.isFetching}
      rowKey={(row) => binding.rowId(row)}
      label={t(block.title ?? "title")}
      empty={empty}
      onRetry={() => void rows.refetch()}
    />
  );
}

function CalloutBlock({
  block,
  binding,
  record,
  subject,
}: {
  block: BlockOf<"callout">;
  binding: CalloutBlockBinding<unknown> | undefined;
  record: unknown;
  subject: Subject;
}) {
  const { t, reading } = usePage();
  if (binding?.when && !binding.when(record)) return null;
  const values = binding?.values?.(record, reading);
  return (
    <div className="flex flex-col gap-2">
      <Alert
        variant={block.tone}
        title={t(block.title ?? "title", values)}
        message={
          <div className="flex flex-col items-start gap-3">
            {block.body && <p>{t(block.body, values)}</p>}
            {block.action && <ActionButton action={block.action} subject={subject} />}
          </div>
        }
      />
    </div>
  );
}

function ListBlock({
  block,
  binding,
  record,
  subject,
}: {
  block: BlockOf<"list">;
  binding: ListBlockBinding<unknown> | undefined;
  record: unknown;
  subject: Subject;
}) {
  const { t, reading } = usePage();
  const items = block.items.filter((item) => binding?.items[item.id]?.when?.(record) ?? true);
  return (
    <ItemGroup separated>
      {items.map((item) => {
        const own = binding?.items[item.id];
        const chip = own?.chip?.(record, reading);
        return (
          <Item key={item.id} className="flex-wrap">
            {item.icon && (
              <ItemMedia variant="icon">
                <PageIcon name={item.icon} />
              </ItemMedia>
            )}
            <ItemContent className="min-w-40">
              <ItemTitle>{t(item.label)}</ItemTitle>
              {item.description && <ItemDescription>{t(item.description)}</ItemDescription>}
            </ItemContent>
            <ItemActions>
              {chip && <Chips chips={[chip]} />}
              {item.action && (
                <ActionButton
                  action={item.action}
                  subject={subject}
                  label={own?.actionLabel?.(record, reading)}
                />
              )}
            </ItemActions>
          </Item>
        );
      })}
    </ItemGroup>
  );
}

function FormBlock({
  block,
  binding,
  record,
}: {
  block: BlockOf<"form">;
  binding: FormBlockBinding<unknown>;
  record: unknown;
}) {
  const { t, params, perform, tools, offered } = usePage();
  const { submit } = block;
  if (!submit?.operation || !offered(submit.operation)) return null;
  const { operation } = submit;
  return (
    <PageForm
      groups={[{ id: block.id, fields: block.fields }]}
      bindings={binding.fields}
      initial={binding.initial(record)}
      about={record}
      submitLabel={t(submit.label)}
      successMessage={t(submit.toast ?? submit.label)}
      onSubmit={async (values: FormValues) => {
        await perform(operation, binding.request(values, params, record));
        binding.after?.(values, tools);
      }}
    />
  );
}

/** One block of a page, whatever it is made of. */
/** A record's facts, each value named where its binding says who knows the names. */
function Facts({
  rows,
  bindings,
  record,
}: {
  rows: readonly PageFact[];
  bindings: Readonly<Record<string, Fact<unknown>>>;
  record: unknown;
}) {
  const { t, reading } = usePage();
  const tPages = useTranslations("pages");
  const { byId } = useChoices(
    rows.flatMap(({ id }) => {
      const choices = bindings[id]?.names;
      return choices ? [{ id, choices }] : [];
    }),
    record,
  );
  const named = (id: string, value: CellValue): CellValue => {
    const known = byId[id];
    if (!known) return value;
    const nameOf = (raw: unknown) => known.find((one) => one.value === raw)?.label;
    if (Array.isArray(value)) {
      return (value as readonly Chip[]).map((chip) => ({
        ...chip,
        label: nameOf(chip.label) ?? chip.label,
      }));
    }
    return nameOf(value) ?? value;
  };
  return (
    <FactList
      items={rows.map((row) => {
        const own = bindings[row.id];
        const value = named(row.id, own?.value(record, reading));
        const missing = value === null || value === undefined || value === "";
        return {
          id: row.id,
          label: t(row.label),
          value: missing ? undefined : <Cell kind={row.kind} value={value} />,
          missingReason: tPages("not-set"),
          // The record's own word for the absence, where its binding has one.
          ...(own?.empty !== undefined && { missingShown: reading.words(own.empty) }),
        };
      })}
    />
  );
}

/**
 * Whether an action puts rows in a table: a page that makes one, or a form
 * dialog that adds one. A dialog that acts on the rows already there —
 * reordering them, ending them all, anything confirmed — has nothing to act on
 * in an empty table.
 */
export function fillsTable(action: PageAction, config: Pick<PageConfig, "dialogs">): boolean {
  if (action.to?.startsWith("view:")) return true;
  if (!action.to?.startsWith("dialog:")) return false;
  const dialog = config.dialogs[action.to.slice("dialog:".length)];
  const method = (action.operation ?? dialog?.confirm.operation)?.method;
  return dialog?.kind === "form" && dialog.tone === undefined && method === "POST";
}

export function PageBlockView({
  block,
  binding,
  subject,
}: {
  block: PageBlock;
  binding: BlockBinding | undefined;
  subject: Subject;
}) {
  const { config, t, reading } = usePage();

  if (binding?.kind === "custom") {
    return (
      <BlockFrame block={block} subject={subject}>
        <binding.Component record={subject.record as never} />
      </BlockFrame>
    );
  }
  if (block.type === "callout") {
    const own = binding?.kind === "callout" ? binding : undefined;
    return (
      <BlockBoundary fallback={null}>
        <WithRecord source={own?.source} subject={subject} quiet>
          {(record) => (
            <CalloutBlock block={block} binding={own} record={record} subject={subject} />
          )}
        </WithRecord>
      </BlockBoundary>
    );
  }

  /** An empty table offers what would fill it, and not a second refresh. */
  const nothing = (word: string) => (
    <EmptyState
      title={reading.words(word)}
      action={
        <ActionButtons
          actions={block.actions?.filter((action) => fillsTable(action, config))}
          subject={subject}
        />
      }
    />
  );

  // Its own card holds its title and its actions, so no frame goes round it.
  if (block.type === "table" && binding?.kind === "table") {
    return (
      <TableBlock
        block={block}
        binding={binding}
        empty={nothing(binding.empty)}
        subject={subject}
      />
    );
  }

  const body = (): React.ReactNode => {
    if (block.type === "timeline" && binding?.kind === "timeline") {
      return <TimelineBlock block={block} binding={binding} empty={nothing(binding.empty)} />;
    }
    if (block.type === "fields" && binding?.kind === "fields") {
      return (
        <WithRecord source={binding.source} subject={subject}>
          {(record) => (
            <Card>
              <CardContent>
                <Facts rows={block.rows} bindings={binding.rows} record={record} />
              </CardContent>
            </Card>
          )}
        </WithRecord>
      );
    }
    if (block.type === "stats" && binding?.kind === "stats") {
      return (
        <WithRecord source={binding.source} subject={subject}>
          {(record) => (
            // Four share one row where the column is wide enough, measured on
            // the column and not the screen: a side column of four stays two by two.
            <div className="@container">
              <div
                className={cn(
                  "grid grid-cols-2 gap-4",
                  block.items.length === 4 ? "@3xl:grid-cols-4" : "lg:grid-cols-3",
                )}
              >
                {block.items.map((item) => {
                  const bound = binding.items[item.id];
                  const chip = bound?.chip?.(record, reading);
                  return (
                    <Card key={item.id}>
                      <CardHeader>
                        <CardTitle className="text-foreground-muted font-medium">
                          {t(item.label)}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="flex flex-col items-start gap-2">
                        <span className="text-title-sm text-foreground font-semibold">
                          <Cell kind={item.kind} value={bound?.value(record, reading)} />
                        </span>
                        {chip && (
                          <StatusChip tone={chip.tone} wrap>
                            {chip.label}
                          </StatusChip>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </WithRecord>
      );
    }
    if (block.type === "list" && (!binding || binding.kind === "list")) {
      return (
        <WithRecord source={binding?.source} subject={subject}>
          {(record) => (
            <Card>
              <CardContent>
                <ListBlock block={block} binding={binding} record={record} subject={subject} />
              </CardContent>
            </Card>
          )}
        </WithRecord>
      );
    }
    if (block.type === "form" && binding?.kind === "form") {
      return (
        <WithRecord source={binding.source} subject={subject}>
          {(record) => (
            <Card>
              <CardContent>
                <FormBlock block={block} binding={binding} record={record} />
              </CardContent>
            </Card>
          )}
        </WithRecord>
      );
    }
    // `bindingProblems` fails a test before anybody sees this.
    return <Skeleton className="h-24 w-full" />;
  };

  return (
    <BlockFrame block={block} subject={subject}>
      {body()}
    </BlockFrame>
  );
}

/**
 * A page's main column, and the narrower one beside it where there is one. Both
 * are parts of what the page says, so neither is a landmark of its own.
 */
export function PageColumns({ main, side }: { main: React.ReactNode; side?: React.ReactNode }) {
  if (!side) return <div className="flex min-w-0 flex-col gap-8">{main}</div>;
  return (
    <div className="flex flex-col gap-8 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-8">{main}</div>
      <div className="flex min-w-0 flex-col gap-6 xl:w-80 xl:shrink-0">{side}</div>
    </div>
  );
}
