"use client";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Breadcrumb, type BreadcrumbCrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { ColumnPicker } from "@/components/ui/data-table";
import { DetailShell } from "@/components/ui/detail-shell";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterBar, type FilterDefinition } from "@/components/ui/filter-bar";
import { HeadingLevelProvider } from "@/components/ui/heading-level";
import type { ListScope } from "@/components/ui/list-scope";
import { ListShell } from "@/components/ui/list-shell";
import { ListSort } from "@/components/ui/list-sort";
import { SkeletonText } from "@/components/ui/skeleton";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import { useTablePreferences } from "@/hooks/useTablePreferences";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { usePublishShellTitle } from "@/hooks/useShellTitle";
import { isAppError, TRANSPORT_ERROR, type AppError } from "@/lib/api/app-error";
import {
  clearedQuery,
  isFiltered,
  withFilter,
  withoutExcluded,
  type ListQuery,
} from "@/lib/api/list-query";
import { useSession } from "@/lib/api/react/SessionProvider";
import { cn } from "@/lib/cn";
import { useNavigationState } from "@/lib/navigation/NavigationProvider";
import { displayText, formatNumber } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";

import { ActionButton, ActionButtons, PageActions } from "./actions";
import type {
  AskedAgain,
  Chip,
  FormBinding,
  ListBinding,
  Reading,
  RecordBinding,
  RecordSource,
} from "./binding";
import { Chips } from "./cells";
import { useChoices } from "./choices";
import { PageBulk, type Ticked } from "./bulk";
import { PageIcon } from "./icons";
import { OwnHeadingProvider, useOwnHeadingSlots } from "./own-heading";
import { PageBlockView, PageColumns, ReadFailure, TABLE_ROWS } from "./blocks";
import { Figures, TabCount as TableTabCount, useCountLine, useFigures } from "./counts";
import { PageForm } from "./lazy-page-form";
import { Note } from "./PageDialogs";
import { NO_SUBJECT, usePage, useRecord, type Subject } from "./PageProvider";
import { PageTable, unasked, useRows } from "./PageTable";
import { usePageSavedViews } from "./saved-views";
import type {
  PageBlock,
  PageFormView,
  PageListView,
  PageRecordView,
  PageTab,
  PageView,
} from "./schema";

const PAGE = { pageSize: 25 };
/** The tab that narrows nothing, where a list draws tabs from a filter. */
const ALL_TABS = "all";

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
  const { binding, config, offered, t, viewHref } = usePage();
  const above = view.back ? config.views[view.back] : undefined;
  if (!view.back || !above) return [];
  // No way back to a list this operator may not read.
  const list = binding.views[view.back];
  if (list?.kind === "list" && !offered(list.operation)) return [];
  return [
    { key: view.back, label: t(above.title), href: viewHref(view.back) },
    { key: "here", label: here },
  ];
}

/** The heading of a page that is neither a list nor a record. */
function PageFrame({
  view,
  title,
  subtitle,
  phoneTitle,
  subject = NO_SUBJECT,
  actionsRef,
  chipsRef,
  chips = [],
  children,
}: {
  view: PageView;
  title: string;
  /** In place of the config's own line, already in words. */
  subtitle?: React.ReactNode;
  /** The one header of a phone, in its top bar. */
  phoneTitle?: string;
  subject?: Subject;
  /** Where a view drawn by hand puts buttons of its own. */
  actionsRef?: (element: HTMLElement | null) => void;
  /** Where a view drawn by hand puts chips of its own, beside the title. */
  chipsRef?: (element: HTMLElement | null) => void;
  /** Beside the title: the record's state, or that what the page makes is experimental. */
  chips?: readonly Chip[];
  children: React.ReactNode;
}) {
  const { t } = usePage();
  const trail = useTrail(view, title);
  const phone = useIsMobile();
  // A page under a list lends its title to the phone's top bar, which is then
  // the one header there: a form's own heading steps back from the eye.
  usePublishShellTitle(phoneTitle ?? (trail.length > 0 ? title : undefined));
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
        {phoneTitle && <h1 className="sr-only lg:hidden">{phoneTitle}</h1>}
        <header
          className={cn(
            "flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start md:justify-between",
            phoneTitle && "max-lg:hidden",
          )}
        >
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
                {chipsRef && (
                  <span
                    ref={chipsRef}
                    className="inline-flex flex-wrap items-center gap-1.5 empty:hidden"
                  />
                )}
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
            {(subtitle || view.subtitle) && (
              // The whole width on a phone: a narrow column strands its last word.
              <p className="text-theme-sm text-foreground-muted md:max-w-prose">
                {subtitle || (view.subtitle && t(view.subtitle))}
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
            {actionsRef && <div ref={actionsRef} className="contents" />}
          </div>
        </header>
        {children}
      </div>
    </HeadingLevelProvider>
  );
}

export function ListView({ view, binding }: { view: PageListView; binding: ListBinding<unknown> }) {
  const { t, reading, params, offered, runElsewhere, config } = usePage();
  const phone = useIsMobile();
  const tPages = useTranslations("pages");
  const { session } = useSession();
  const title = t(view.title, params);
  // A list under another page leads back to it, as every page under one does: from the
  // phone's top bar, or from the line above its title.
  const trail = useTrail(view, title);
  usePublishShellTitle(trail.length > 0 ? title : undefined);
  const [asked, ask] = useListQueryUrl(PAGE);
  // Views of a list this role may not read would be refused with it.
  const saved = usePageSavedViews(
    offered(binding.operation) ? binding.savedViews : undefined,
    asked,
    ask,
    PAGE,
  );
  const { query } = saved;
  // A filter the server refuses beside another clears it when that one is chosen.
  const excludes = Object.fromEntries(
    Object.values(binding.filters ?? {}).flatMap(({ key, excludes: others }) =>
      others?.length ? [[key, others]] : [],
    ),
  );
  const setQuery = (next: ListQuery) => saved.setQuery(withoutExcluded(query, next, excludes));
  const rows = useRows(binding, query);
  const { result, error, endpoint } = rows;
  const figures = useFigures(binding);
  const count = useCountLine(binding, figures);
  const [arranged, arrange] = useTablePreferences(`${config.id}:${view.path}`);
  // The bottom bar's create button already leads here on a phone: the page's
  // own create stays in its header rather than floating over the bar's.
  const { quickCreate } = useNavigationState();
  const barCreates = quickCreate.some((entry) => entry.path === view.path);
  const listed = view.columns.filter(({ id }) => binding.columns[id] !== undefined);
  const sorts = listed.flatMap(({ id, label }) => {
    const field = binding.columns[id]?.sort;
    return field && endpoint.sortable?.includes(field) ? [{ field, label: t(label) }] : [];
  });
  // The whole list's count, for the "all" tab: read whenever the list shows
  // all of it, and kept while a view narrows it.
  const [whole, setWhole] = React.useState<number>();
  const counted = saved.everything ? result?.total : undefined;
  if (counted !== undefined && counted !== whole) setWhole(counted);

  const [ticked, setTicked] = React.useState<Ticked>(new Map());
  const here = new Map(
    (result?.items ?? []).map((row) => [binding.rowId(row), binding.rowName(row, reading)]),
  );
  const tick = (ids: ReadonlySet<string>) =>
    setTicked((now) => new Map([...ids].map((id) => [id, here.get(id) ?? now.get(id) ?? id])));
  const { bulk } = binding;

  // Choices this role may not read are not asked for: the answer would be a refusal.
  const readable = (id: string) => {
    const choices = binding.filters?.[id]?.choices;
    return choices !== undefined && offered(choices.operation) ? choices : undefined;
  };
  const offers = (view.filters ?? []).flatMap(({ id }) => {
    const choices = readable(id);
    return choices ? [{ id, choices }] : [];
  });
  const { byId } = useChoices(offers);
  const filters = (view.filters ?? []).flatMap((filter): FilterDefinition[] => {
    const own = binding.filters?.[filter.id];
    if (own?.range) return [{ key: own.key, kind: "date-range", label: t(filter.label) }];
    if (!own) return [];
    // A filter made only of choices that cannot be read has nothing to offer.
    if (own.choices && !own.options && !readable(filter.id)) return [];
    const options = [...(own.options?.(reading, rows.every) ?? []), ...(byId[filter.id] ?? [])];
    // One way to be on is a toggle: a select of one option says it twice.
    const toggle = options.length === 1 && !own.choices;
    return [{ key: own.key, kind: toggle ? "toggle" : "select", label: t(filter.label), options }];
  });

  const empty = (
    <EmptyState
      icon={view.empty.icon && <PageIcon name={view.empty.icon} className="size-6" />}
      title={t(view.empty.title)}
      description={view.empty.body && t(view.empty.body)}
      action={view.empty.action && <ActionButton action={view.empty.action} subject={NO_SUBJECT} />}
    />
  );

  // A list that waits for a search asks nothing until then, so nothing refuses
  // it either: a role that may not read it is told so before it types.
  const refused =
    !result && (error?.status === 403 || (session !== null && !offered(binding.operation)));
  // A filter that shows what the list leaves out by default, not yet asked for.
  const hidden = Object.values(binding.filters ?? {}).find(
    (filter) => filter.reveals !== undefined && query.filters?.[filter.key] === undefined,
  );
  const emptyHere =
    hidden && !isFiltered(query) ? (
      <EmptyState
        icon={view.empty.icon && <PageIcon name={view.empty.icon} className="size-6" />}
        title={tPages("none-shown")}
        description={tPages("none-shown-body")}
        action={
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setQuery(withFilter(query, hidden.key, hidden.reveals))}
          >
            {tPages("show-hidden")}
          </Button>
        }
      />
    ) : (
      empty
    );

  // Refused is not failed: a retry would be refused again.
  if (refused) {
    return (
      <PageFrame view={{ ...view, actions: undefined }} title={title}>
        {error?.runElsewhere || runElsewhere(binding.operation) ? (
          <ErrorState kind="run-elsewhere" />
        ) : (
          <ErrorState kind="forbidden" message={error?.message} />
        )}
      </PageFrame>
    );
  }
  // Off on this installation: asking again would be refused the same way.
  if (!result && error?.switchedOff) {
    return (
      <PageFrame view={{ ...view, actions: undefined }} title={title}>
        <ErrorState kind="switched-off" />
      </PageFrame>
    );
  }

  // Tabs drawn from a filter over rows read all at once, each with its count.
  const tabFilter = binding.tabsFrom ? binding.filters?.[binding.tabsFrom] : undefined;
  const tabs: ListScope[] | undefined =
    tabFilter?.options && tabFilter.holds && rows.every.length > 0
      ? [
          { id: ALL_TABS, label: tPages("all"), count: rows.every.length },
          ...tabFilter.options(reading, rows.every).map((option) => ({
            id: option.value,
            label: option.label,
            count: rows.every.filter((row) => tabFilter.holds!(row, option.value)).length,
          })),
        ]
      : undefined;
  const tabValue = tabFilter && query.filters?.[tabFilter.key];
  const tab =
    tabs && typeof tabValue === "string" && tabs.some(({ id }) => id === tabValue)
      ? tabValue
      : ALL_TABS;

  const waiting = unasked(binding, query);
  // A list with tabs, filters or a search keeps them on an empty page: one of
  // them may be what shows the rows a default leaves out — the inactive ones,
  // another tab — and the empty state is then drawn under them, in the table's
  // place. Only a list with nothing to change stands alone as "nothing yet".
  const searchable = endpoint.searchable === true || filters.length > 0;
  const hasToolbar = Boolean(saved.bar) || searchable;
  const above = { ...NO_SUBJECT, query };
  const primary = view.actions?.filter((action) => action.primary);
  const others = view.actions?.filter((action) => !action.primary) ?? [];
  const behind = others.length > 0 || Boolean(view.more?.length);
  const badges = binding.chips?.(reading) ?? [];
  return (
    <ListShell
      breadcrumb={trail.length > 0 && !phone ? trail : undefined}
      title={
        badges.length > 0 ? (
          <>
            {title}
            <span aria-hidden="true" className="ms-2 inline-flex align-middle">
              <Chips chips={badges} />
            </span>
          </>
        ) : (
          title
        )
      }
      description={view.subtitle && t(view.subtitle)}
      meta={count}
      status={
        waiting
          ? "ready"
          : !result
            ? error
              ? "error"
              : "loading"
            : // A search that matched nothing keeps its box on the page: that is
              // the thing to change. The table says so instead of the shell.
              result.total === 0 && !isFiltered(query) && !hasToolbar
              ? "empty"
              : "ready"
      }
      actions={
        behind && !phone ? (
          <PageActions actions={others} more={view.more} subject={above} title={title} />
        ) : undefined
      }
      // On a phone the `⋯` sits on the title's line, as on every other page.
      menu={
        behind && phone ? (
          <PageActions
            actions={others}
            more={view.more}
            subject={above}
            title={title}
            part="menu"
          />
        ) : undefined
      }
      primaryAction={<ActionButtons actions={primary} subject={above} />}
      floatPrimary={!barCreates}
      empty={empty}
      errorMessage={error?.message}
      requestId={error?.requestId}
      onRetry={() => void rows.refetch()}
      retryAt={error?.retryAt}
      scopes={tabs}
      scope={tabs ? tab : undefined}
      onScopeChange={
        tabFilter
          ? (id) => setQuery(withFilter(query, tabFilter.key, id === ALL_TABS ? undefined : id))
          : undefined
      }
    >
      <div className="flex flex-col gap-4">
        {view.callout && <Note tone={view.callout.tone}>{t(view.callout.body)}</Note>}
        {binding.Above && <binding.Above query={query} onQueryChange={setQuery} />}
        {figures && <Figures figures={figures} query={query} onQueryChange={setQuery} />}
        {saved.bar?.(whole)}
        {searchable && (
          <FilterBar
            filters={filters}
            endpoint={endpoint}
            query={query}
            onQueryChange={setQuery}
            resultCount={result?.total}
            searchPlaceholder={
              binding.searchHint?.(query, reading) ?? (view.search && t(view.search))
            }
            searching={rows.isFetching}
            // A phone orders its cards from the line above them, and has no columns to pick.
            end={
              <div className="flex items-center gap-2 max-md:hidden">
                <ListSort
                  fields={sorts}
                  query={query}
                  onQueryChange={setQuery}
                  disabled={!result}
                />
                <ColumnPicker
                  iconOnly
                  columns={listed.map(({ id, label }) => ({ id, header: t(label) }))}
                  preferences={arranged}
                  onChange={arrange}
                  lockedId={listed[0]?.id}
                />
              </div>
            }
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
            columnPreferences={searchable ? { value: arranged, onChange: arrange } : undefined}
            empty={emptyHere}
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

const OVERVIEW = "overview";

/**
 * The count beside a tab's name: what the binding says the record carries, or
 * else the total of the one table the tab holds. A tab of several tables, or
 * of none, is not counted, since nothing says which of them it would be, and nor
 * is an overview: its table is one part of the record, and not what the tab is.
 */
function badgeOf(tab: PageTab, binding: RecordBinding<unknown>, record: unknown): React.ReactNode {
  const own = binding.badges?.[tab.id];
  if (own === false) return undefined;
  if (own) return own(record as never) ?? undefined;
  if (tab.id === OVERVIEW) return undefined;
  const tables = [...tab.main, ...(tab.side ?? [])].flatMap((block) => {
    const bound = binding.blocks[`${tab.id}.${block.id}`];
    return bound && (bound.kind === "table" || bound.kind === "timeline") ? [bound] : [];
  });
  return tables.length === 1 ? <TableTabCount source={tables[0]!} rows={TABLE_ROWS} /> : undefined;
}

/** Asks a binding's `useClosed`, as a hook, for one record. */
function Closable<T>({
  useClosed,
  record,
  reading,
  children,
}: {
  useClosed: (record: T, reading: Reading) => string | null | undefined;
  record: T;
  reading: Reading;
  children: (closed: string | null | undefined) => React.ReactNode;
}) {
  return <>{children(useClosed(record, reading))}</>;
}

const NONE: readonly string[] = [];
const noneHidden = () => NONE;

/** The count beside a tab's name, once it is read. */
function TabCount({ source }: { source: RecordSource<number | null> }) {
  const { reading } = usePage();
  const { record } = useRecord(source);
  return typeof record === "number" ? formatNumber(record, { locale: reading.locale }) : null;
}

export function RecordView({
  view,
  binding,
}: {
  view: PageRecordView;
  binding: RecordBinding<unknown>;
}) {
  const { binding: page, offered, params, reading, t, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const locale = useLocale();
  const { record, data, error, refetch } = useRecord(binding.source);
  const phone = useIsMobile();

  const ready = record !== undefined && record !== null;
  const counted = useRecord(ready ? binding.counts : undefined).record;
  const useHidden = binding.useHiddenTabs ?? noneHidden;
  const hidden = useHidden(record);
  // A tab that is another page is a link to it, for whoever that page would let in.
  const shown = view.tabs.filter(
    (tab) => !hidden.includes(tab.id) && (!tab.href || offered(tab.operation)),
  );
  const own = shown.filter((tab) => !tab.href);
  const links = shown.flatMap((tab) =>
    tab.href ? [{ id: tab.id, label: t(tab.label), href: tab.href }] : [],
  );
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
    : error?.switchedOff
      ? "switched-off"
      : data !== undefined || error?.status === 404
        ? "not-found"
        : error?.status === 403
          ? "forbidden"
          : error
            ? "error"
            : "loading";

  const Refused = !ready && error?.key ? binding.refused?.[error.key] : undefined;
  if (Refused && error) {
    return (
      <PageFrame view={{ ...view, actions: undefined, more: undefined }} title={title}>
        <Refused error={error} />
      </PageFrame>
    );
  }

  const [first, ...rest] = ready ? (binding.chips?.(record, reading) ?? []) : [];
  const words =
    ready && binding.subtitle
      ? binding.subtitle(record, reading)
      : view.subtitle && t(view.subtitle);

  const one = (tab: string, block: PageBlock) => (
    <PageBlockView
      key={block.id}
      block={block}
      binding={binding.blocks[`${tab}.${block.id}`]}
      subject={subject}
    />
  );
  // Two halves in a row share it on a wide screen; a half alone keeps the whole.
  const blocks = (tab: string, list: readonly PageBlock[]) => {
    const drawn: React.ReactNode[] = [];
    for (let index = 0; index < list.length; index++) {
      const block = list[index]!;
      const next = list[index + 1];
      if (block.width === "half" && next?.width === "half") {
        drawn.push(
          <div key={block.id} className="grid gap-4 lg:grid-cols-2">
            {one(tab, block)}
            {one(tab, next)}
          </div>,
        );
        index++;
      } else drawn.push(one(tab, block));
    }
    return drawn;
  };

  // What is said about the record stands over its blocks, on every tab.
  const notice = ready && view.callout && (
    <PageBlockView
      key="callout"
      block={view.callout}
      binding={binding.blocks.callout}
      subject={subject}
    />
  );

  const shell = (
    <DetailShell
      status={status}
      title={title}
      subtitle={
        // The page's direction, not the first letter's: a line that opens on a
        // Latin key is still a Persian line, and the key is isolated.
        words && <span>{displayText(words, { locale })}</span>
      }
      state={first}
      chips={rest.length > 0 && <Chips chips={rest} />}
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
      links={ready ? links : []}
      tabs={
        ready
          ? own.map((tab) => ({
              id: tab.id,
              label: t(tab.label),
              badge: binding.tabCounts?.[tab.id] ? (
                <TabCount source={binding.tabCounts[tab.id]!} />
              ) : counted && tab.id in counted ? (
                (counted[tab.id] ?? undefined)
              ) : (
                badgeOf(tab, binding, record)
              ),
              content: (
                <PageColumns
                  main={notice ? [notice, ...blocks(tab.id, tab.main)] : blocks(tab.id, tab.main)}
                  side={tab.side && blocks(tab.id, tab.side)}
                />
              ),
            }))
          : []
      }
    />
  );
  // A page of blocks is one page: a single tab would lead only to itself.
  if (ready && view.kind === "blocks" && own.length === 1 && links.length === 0) {
    const [only] = own;
    const page = (
      <PageFrame view={view} title={title} subject={subject}>
        <PageColumns
          main={blocks(only!.id, only!.main)}
          side={only!.side && blocks(only!.id, only!.side)}
        />
      </PageFrame>
    );
    if (!binding.useClosed) return page;
    return (
      <Closable useClosed={binding.useClosed} record={record} reading={reading}>
        {(closed) =>
          closed === null ? (
            page
          ) : (
            // Nothing to do here for this record: what is said is why, and
            // nothing is offered that would only be refused.
            <PageFrame view={{ ...view, actions: undefined, more: undefined }} title={title}>
              {closed === undefined ? (
                <SkeletonText lines={3} />
              ) : (
                <EmptyState title={closed} action={null} />
              )}
            </PageFrame>
          )
        }
      </Closable>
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
  const { config, params, offered, perform, reading, runElsewhere, t, tools, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const { session } = useSession();
  const edit = editing ? binding.edit : undefined;
  const start = editing ? undefined : binding.from?.(params);
  const asked = useRecord(edit?.source ?? start);
  const operation = edit?.operation ?? view.submit.operation;

  // An edit is about the record as it was when the form opened. Read again
  // behind the form, it would lend its version to what was typed over an older
  // one, and the save would go over somebody else's without a word. A copy kept
  // from before is not opened on while a newer one is on its way.
  const [held, setHeld] = React.useState<{ record: unknown } | null>(null);
  const [round, setRound] = React.useState(0);
  const [conflict, setConflict] = React.useState(false);
  const [lead, setLead] = React.useState<ReturnType<NonNullable<typeof binding.leadsTo>>>(null);
  if (edit && !held && asked.record && !asked.isFetching) setHeld({ record: asked.record });
  const record = edit ? held?.record : asked.record;
  const loaded = !(edit ?? start) || (record !== undefined && record !== null);
  const reload = () =>
    void asked.refetch().then(() => {
      setHeld(null);
      setConflict(false);
      setRound((now) => now + 1);
    });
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
    const first = edit?.asksFirst?.(values, record);
    if (first) {
      const asks: AskedAgain<unknown> = { record, values, reason: "" };
      tools.open(first, asks, edit!.name(record));
      // The dialog sends it, or nobody does: the form must not say it was saved.
      throw {
        code: TRANSPORT_ERROR.UNKNOWN,
        message: tPages("asked-first"),
        status: 0,
      } satisfies AppError;
    }
    if (edit?.movedOn) {
      const now = await asked.refetch({ throwOnError: true });
      const { source } = edit;
      const fresh = source.pick ? source.pick(now.data as never, params) : now.data;
      if (edit.movedOn(record, fresh)) {
        setConflict(true);
        // The bar at the foot says it, so the refusal has no words of its own.
        throw {
          code: TRANSPORT_ERROR.UNKNOWN,
          message: "",
          status: 0,
        } satisfies AppError;
      }
    }
    const parts = edit
      ? edit.request(values, params, record, reading)
      : binding.request?.(values, params, record ?? undefined, reading);
    let answer: unknown;
    setLead(null);
    try {
      answer = await perform(operation!, parts);
    } catch (error) {
      if (isAppError(error)) setLead(binding.leadsTo?.(error, reading) ?? null);
      if (edit && isAppError(error) && error.changedSinceRead) setConflict(true);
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
    if (session && !offered(operation))
      return <ErrorState kind={runElsewhere(operation) ? "run-elsewhere" : "forbidden"} />;
    if (!loaded) {
      return asked.error ? (
        <ReadFailure error={asked.error} onRetry={() => void asked.refetch()} />
      ) : asked.data !== undefined && !asked.isFetching ? (
        // The answer came, and what the address names is not in it.
        <ErrorState kind="not-found" />
      ) : (
        <SkeletonText lines={6} />
      );
    }
    return (
      <PageColumns
        main={
          <>
            {binding.Above && <binding.Above />}
            {lead && (
              <Button asChild variant="outline" className="self-start">
                <Link href={viewHref(lead.view, lead.params)}>{lead.label}</Link>
              </Button>
            )}
            <PageForm
              key={round}
              groups={view.sections.map((section) => ({
                id: section.id,
                title: t(section.title),
                description: section.description && t(section.description),
                fields: section.fields,
              }))}
              bindings={binding.fields}
              initial={
                edit
                  ? edit.initial(record, reading)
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
              saveBar={{
                onCancel: back ? () => tools.go(back) : undefined,
                conflict: conflict ? { onReload: reload } : undefined,
              }}
              onSubmit={send}
            />
          </>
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
      // `⋯` acts on the record, so it waits for it: a new form has none.
      view={
        edit
          ? { ...view, subtitle: undefined, more: loaded ? view.more : undefined }
          : { ...view, more: undefined }
      }
      title={title}
      subject={subject}
      chips={chips}
    >
      {body()}
    </PageFrame>
  );
}

/** A view drawn by hand, under the heading its config gives it. */
export function CustomView({
  view,
  subtitle,
  children,
}: {
  view: PageView;
  /** In place of the config's own. */
  subtitle?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { params, t } = usePage();
  // The view may name the page once it has read what it shows.
  const { heading, slots, actionsRef, chipsRef } = useOwnHeadingSlots();
  return (
    <PageFrame
      view={view}
      title={heading?.title ?? t(view.title, params)}
      subtitle={heading?.subtitle ?? subtitle}
      phoneTitle={heading?.phone}
      actionsRef={actionsRef}
      chipsRef={chipsRef}
    >
      <OwnHeadingProvider slots={slots}>{children}</OwnHeadingProvider>
    </PageFrame>
  );
}
