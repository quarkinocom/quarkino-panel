"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Breadcrumb, type BreadcrumbCrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { DetailShell } from "@/components/ui/detail-shell";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterBar, type FilterDefinition } from "@/components/ui/filter-bar";
import { HeadingLevelProvider } from "@/components/ui/heading-level";
import { ListShell } from "@/components/ui/list-shell";
import { SkeletonText } from "@/components/ui/skeleton";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { usePublishShellTitle } from "@/hooks/useShellTitle";
import { isAppError } from "@/lib/api/app-error";
import { clearedQuery, isFiltered } from "@/lib/api/list-query";
import { useSession } from "@/lib/api/react/SessionProvider";
import { cn } from "@/lib/cn";
import type { FormValues } from "@/lib/forms/types";

import { ActionButton, ActionButtons, PageActions } from "./actions";
import type { AskedAgain, Chip, FormBinding, ListBinding, RecordBinding } from "./binding";
import { Chips } from "./cells";
import { useChoices } from "./choices";
import { PageBulk, type Ticked } from "./bulk";
import { PageIcon } from "./icons";
import { PageBlockView, PageColumns, ReadFailure } from "./blocks";
import { PageForm } from "./lazy-page-form";
import { NO_SUBJECT, usePage, useRecord, type Subject } from "./PageProvider";
import { PageTable, unasked, useRows } from "./PageTable";
import { usePageSavedViews } from "./saved-views";
import type { PageBlock, PageFormView, PageListView, PageRecordView, PageView } from "./schema";

const PAGE = { pageSize: 25 };

/** The view whose address is an edit address without its last step, if there is one. */
export function recordViewOf(
  views: Readonly<Record<string, PageView>>,
  editPath: string | undefined,
): string | undefined {
  const own = editPath?.replace(/\/edit$/, "");
  if (!own || own === editPath) return undefined;
  return Object.entries(views).find(
    ([, other]) => other.kind === "detail" && other.path === own,
  )?.[0];
}

/** The way up from a view, in the words of the views above it. */
function useTrail(view: PageView, here: string): BreadcrumbCrumb[] {
  const { config, t, viewHref } = usePage();
  const above = view.back ? config.views[view.back] : undefined;
  if (!view.back || !above) return [];
  return [
    { key: view.back, label: t(above.title), href: viewHref(view.back) },
    { key: "here", label: here },
  ];
}

/** The heading of a page that is neither a list nor a record. */
function PageFrame({
  view,
  title,
  subject = NO_SUBJECT,
  chips = [],
  children,
}: {
  view: PageView;
  title: string;
  subject?: Subject;
  /** Beside the title: the record's state, or that what the page makes is experimental. */
  chips?: readonly Chip[];
  children: React.ReactNode;
}) {
  const { t } = usePage();
  const trail = useTrail(view, title);
  const phone = useIsMobile();
  // A page under a list lends its title to the phone's top bar, which is then
  // the one header there: a form's own heading steps back from the eye.
  usePublishShellTitle(trail.length > 0 ? title : undefined);
  const more = "more" in view ? view.more : undefined;
  return (
    <HeadingLevelProvider level={2}>
      <div className="flex flex-col gap-6">
        {trail.length > 0 && (
          // The phone's top bar is the way back below `lg`.
          <div className="max-lg:hidden">
            <Breadcrumb items={trail} />
          </div>
        )}
        <header className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start md:justify-between">
          <div className="flex min-w-0 flex-col gap-1 md:flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <h1
                  className={cn(
                    "text-title-sm text-foreground font-semibold text-balance",
                    view.kind === "form" && "max-lg:[[data-shell-title]_&]:sr-only",
                  )}
                >
                  {title}
                </h1>
                {chips.length > 0 && <Chips chips={chips} />}
              </div>
              {phone && (
                <PageActions
                  actions={view.actions}
                  more={more}
                  subject={subject}
                  title={title}
                  part="menu"
                />
              )}
            </div>
            {view.subtitle && (
              // The whole width on a phone: a narrow column strands its last word.
              <p className="text-theme-sm text-foreground-muted md:max-w-prose">
                {t(view.subtitle)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 empty:hidden">
            <PageActions
              actions={view.actions}
              more={more}
              subject={subject}
              title={title}
              part={phone ? "buttons" : "all"}
            />
          </div>
        </header>
        {children}
      </div>
    </HeadingLevelProvider>
  );
}

export function ListView({ view, binding }: { view: PageListView; binding: ListBinding<unknown> }) {
  const { t, reading, params, offered } = usePage();
  const tPages = useTranslations("pages");
  const title = t(view.title, params);
  const [asked, ask] = useListQueryUrl(PAGE);
  const saved = usePageSavedViews(binding.savedViews, asked, ask, PAGE);
  const { query, setQuery } = saved;
  const rows = useRows(binding, query);
  const { result, error, endpoint } = rows;

  const [ticked, setTicked] = React.useState<Ticked>(new Map());
  const here = new Map(
    (result?.items ?? []).map((row) => [binding.rowId(row), binding.rowName(row, reading)]),
  );
  const tick = (ids: ReadonlySet<string>) =>
    setTicked((now) => new Map([...ids].map((id) => [id, here.get(id) ?? now.get(id) ?? id])));
  const { bulk } = binding;

  const offers = (view.filters ?? []).flatMap(({ id }) => {
    const choices = binding.filters?.[id]?.choices;
    return choices ? [{ id, choices }] : [];
  });
  const { byId } = useChoices(offers);
  const filters = (view.filters ?? []).flatMap((filter): FilterDefinition[] => {
    const own = binding.filters?.[filter.id];
    if (own?.range) return [{ key: own.key, kind: "date-range", label: t(filter.label) }];
    return own
      ? [
          {
            key: own.key,
            kind: "select",
            label: t(filter.label),
            options: [...(own.options?.(reading, rows.every) ?? []), ...(byId[filter.id] ?? [])],
          },
        ]
      : [];
  });

  const empty = (
    <EmptyState
      icon={view.empty.icon && <PageIcon name={view.empty.icon} className="size-6" />}
      title={t(view.empty.title)}
      description={view.empty.body && t(view.empty.body)}
      action={view.empty.action && <ActionButton action={view.empty.action} subject={NO_SUBJECT} />}
    />
  );

  // Refused is not failed: a retry would be refused again.
  if (!result && error?.status === 403) {
    return (
      <PageFrame view={{ ...view, actions: undefined }} title={title}>
        <ErrorState kind="forbidden" message={error.message} />
      </PageFrame>
    );
  }

  const waiting = unasked(binding, query);
  const above = { ...NO_SUBJECT, query };
  const primary = view.actions?.filter((action) => action.primary);
  const others = view.actions?.filter((action) => !action.primary);
  return (
    <ListShell
      title={title}
      description={view.subtitle && t(view.subtitle)}
      status={
        waiting
          ? "ready"
          : !result
            ? error
              ? "error"
              : "loading"
            : // A search that matched nothing keeps its box on the page: that is
              // the thing to change. The table says so instead of the shell.
              result.total === 0 && !isFiltered(query)
              ? "empty"
              : "ready"
      }
      actions={
        others?.length ? <PageActions actions={others} subject={above} title={title} /> : undefined
      }
      primaryAction={<ActionButtons actions={primary} subject={above} />}
      empty={empty}
      errorMessage={error?.message}
      requestId={error?.requestId}
      onRetry={() => void rows.refetch()}
    >
      <div className="flex flex-col gap-4">
        {saved.bar}
        {(endpoint.searchable || filters.length > 0) && (
          <FilterBar
            filters={filters}
            endpoint={endpoint}
            query={query}
            onQueryChange={setQuery}
            resultCount={result?.total}
            searchPlaceholder={view.search && t(view.search)}
            searching={rows.isFetching}
          />
        )}
        {bulk && (
          <PageBulk
            acts={view.bulk}
            binding={bulk}
            ticked={ticked}
            onTicked={tick}
            onPage={[...here.keys()]}
          />
        )}
        {waiting ? (
          <EmptyState title={reading.words(binding.needsSearch!)} action={null} />
        ) : (
          <PageTable
            source={binding}
            columns={view.columns}
            card={view.card}
            bindings={binding.columns}
            rowActions={view.rowActions}
            open={view.open}
            selection={
              bulk && offered(bulk.operation)
                ? { selected: new Set(ticked.keys()), onChange: tick }
                : undefined
            }
            label={title}
            rows={rows}
            query={query}
            onQueryChange={setQuery}
            empty={empty}
            emptyFiltered={
              <EmptyState
                title={tPages("no-results")}
                description={tPages("no-results-body")}
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setQuery(clearedQuery(query))}
                  >
                    {tPages("clear")}
                  </Button>
                }
              />
            }
          />
        )}
      </div>
    </ListShell>
  );
}

export function RecordView({
  view,
  binding,
}: {
  view: PageRecordView;
  binding: RecordBinding<unknown>;
}) {
  const { binding: page, params, reading, t, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const { record, data, error, refetch } = useRecord(binding.source);
  const phone = useIsMobile();

  const ready = record !== undefined && record !== null;
  const title = ready && binding.title ? binding.title(record, reading) : t(view.title);
  // The record's name in the phone's top bar, once it is known.
  usePublishShellTitle(ready && view.back ? title : undefined);
  const trail = useTrail(view, title);
  const subject: Subject = {
    record,
    name: ready ? (page.recordName?.(record as never) ?? title) : title,
    params,
  };
  const status = ready
    ? "ready"
    : data !== undefined || error?.status === 404
      ? "not-found"
      : error?.status === 403
        ? "forbidden"
        : error
          ? "error"
          : "loading";

  const [first, ...rest] = ready ? (binding.chips?.(record, reading) ?? []) : [];
  const words =
    ready && binding.subtitle
      ? binding.subtitle(record, reading)
      : view.subtitle && t(view.subtitle);

  const blocks = (tab: string, list: readonly PageBlock[]) =>
    list.map((block) => (
      <PageBlockView
        key={block.id}
        block={block}
        binding={binding.blocks[`${tab}.${block.id}`]}
        subject={subject}
      />
    ));

  const shell = (
    <DetailShell
      status={status}
      title={title}
      subtitle={
        (words || rest.length > 0) && (
          <span className="flex flex-wrap items-center gap-2">
            {words && <span dir="auto">{words}</span>}
            <Chips chips={rest} />
          </span>
        )
      }
      state={first}
      breadcrumb={trail}
      error={error}
      onRetry={() => void refetch()}
      recovery={
        view.back && (
          <Button asChild size="sm" variant="outline">
            <Link href={viewHref(view.back)}>{tPages("back")}</Link>
          </Button>
        )
      }
      actions={
        <PageActions
          actions={view.actions}
          more={view.more}
          subject={subject}
          title={title}
          part={phone ? "buttons" : "all"}
        />
      }
      menu={
        phone && (
          <PageActions
            actions={view.actions}
            more={view.more}
            subject={subject}
            title={title}
            part="menu"
          />
        )
      }
      tabs={
        ready
          ? view.tabs.map((tab) => ({
              id: tab.id,
              label: t(tab.label),
              content: (
                <PageColumns
                  main={blocks(tab.id, tab.main)}
                  side={tab.side && blocks(tab.id, tab.side)}
                />
              ),
            }))
          : []
      }
    />
  );
  // A page of blocks is one page: a single tab would lead only to itself.
  if (ready && view.kind === "blocks" && view.tabs.length === 1) {
    const [only] = view.tabs;
    return (
      <PageFrame view={view} title={title} subject={subject}>
        <PageColumns
          main={blocks(only!.id, only!.main)}
          side={only!.side && blocks(only!.id, only!.side)}
        />
      </PageFrame>
    );
  }
  if (ready && view.callout) {
    return (
      <div className="flex flex-col gap-5">
        <PageBlockView block={view.callout} binding={binding.blocks.callout} subject={subject} />
        {shell}
      </div>
    );
  }
  if (status !== "loading") return shell;
  // The shell draws a bone where the name will be. The page has one already.
  return (
    <>
      <h1 className="sr-only">{title}</h1>
      {shell}
    </>
  );
}

export function FormView({
  view,
  binding,
  editing,
}: {
  view: PageFormView;
  binding: FormBinding<unknown>;
  editing: boolean;
}) {
  const { config, params, offered, perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const { session } = useSession();
  const edit = editing ? binding.edit : undefined;
  const start = editing ? undefined : binding.from?.(params);
  const asked = useRecord(edit?.source ?? start);
  const operation = edit?.operation ?? view.submit.operation;

  const { record } = asked;
  const loaded = !(edit ?? start) || (record !== undefined && record !== null);
  const title =
    edit && loaded
      ? edit.title
        ? reading.words(edit.title, { name: edit.name(record) })
        : t(view.title, { name: edit.name(record) })
      : t(view.title, { ...params, name: "" });

  const back = view.back;
  // A saved edit goes back to the record it changed, when the page has one:
  // the view at the edit's own address without its last step. A form that is
  // new and edit at once is backed by the list, where an edit was not begun.
  const opened = editing ? recordViewOf(config.views, view.editPath) : undefined;

  const send = async (values: FormValues) => {
    const parts = edit ? edit.request(values, params, record) : binding.request?.(values, params);
    let answer: unknown;
    try {
      answer = await perform(operation!, parts);
    } catch (error) {
      const dialog = isAppError(error) && error.key ? edit?.asksAgain?.[error.key] : undefined;
      if (dialog && isAppError(error)) {
        const again: AskedAgain<unknown> = { record, values, reason: error.message };
        tools.open(dialog, again, edit!.name(record));
      }
      throw error;
    }
    if (!edit && binding.after) binding.after(answer as never, tools);
    else if (edit && opened) tools.go(opened, params);
    else if (back) tools.go(back);
  };

  const body = () => {
    // Nobody signed in is not somebody refused: the page guard deals with them.
    if (session && !offered(operation)) return <ErrorState kind="forbidden" />;
    if (!loaded) {
      return asked.error ? (
        <ReadFailure error={asked.error} onRetry={() => void asked.refetch()} />
      ) : asked.data !== undefined ? (
        // The answer came, and what the address names is not in it.
        <ErrorState kind="not-found" />
      ) : (
        <SkeletonText lines={6} />
      );
    }
    return (
      <PageColumns
        main={
          <PageForm
            groups={view.sections.map((section) => ({
              id: section.id,
              title: t(section.title),
              description: section.description && t(section.description),
              fields: section.fields,
            }))}
            bindings={binding.fields}
            initial={
              edit
                ? edit.initial(record)
                : binding.initialFrom
                  ? binding.initialFrom(record ?? undefined)
                  : binding.initial
            }
            about={record}
            editing={edit !== undefined}
            submitLabel={edit?.submit ? reading.words(edit.submit) : t(view.submit.label)}
            successMessage={
              edit?.toast ? reading.words(edit.toast) : t(view.submit.toast ?? view.submit.label)
            }
            saveBar={{ onCancel: back ? () => tools.go(back) : undefined }}
            onSubmit={send}
          />
        }
        side={view.side?.map((block) => (
          <PageBlockView
            key={block.id}
            block={block}
            binding={binding.blocks?.[block.id]}
            subject={NO_SUBJECT}
          />
        ))}
      />
    );
  };

  // What the form is about, for the actions behind `⋯`, which only an edit has.
  const subject: Subject =
    edit && loaded ? { record, name: edit.name(record), params } : NO_SUBJECT;
  const chips: Chip[] = [
    ...(edit && loaded ? (edit.chips?.(record, reading) ?? []) : []),
    // A resource the backend still calls experimental says so where it is made.
    ...(operation?.experimental
      ? [{ label: tPages("experimental"), tone: "warning" as const }]
      : []),
  ];

  return (
    <PageFrame
      view={edit ? { ...view, subtitle: undefined } : { ...view, more: undefined }}
      title={title}
      subject={subject}
      chips={chips}
    >
      {body()}
    </PageFrame>
  );
}

/** A view drawn by hand, under the heading its config gives it. */
export function CustomView({ view, children }: { view: PageView; children: React.ReactNode }) {
  const { params, t } = usePage();
  return (
    <PageFrame view={view} title={t(view.title, params)}>
      {children}
    </PageFrame>
  );
}
