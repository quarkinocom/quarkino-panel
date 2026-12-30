"use client";

import { ListFilter } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Breadcrumb, type BreadcrumbCrumb } from "@/components/ui/breadcrumb";
import {
  isQueryBorne,
  orderScopes,
  resolveScope,
  type ListScope,
} from "@/components/ui/list-scope";
import { ErrorState } from "@/components/ui/error-state";
import { NumberValue } from "@/components/ui/number-value";
import { Section } from "@/components/ui/section";
import { Skeleton } from "@/components/ui/skeleton";
import { TAB_COUNT_CLASS, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HeadingLevelProvider } from "@/components/ui/heading-level";
import { cn } from "@/lib/cn";

/**
 * The states a page of records is in.
 *
 * `Section`'s five with one split in two, because the split is the one a list
 * screen gets wrong. `empty` is *there are no records*; `no-matches` is *the
 * query matched none of them*. `isFiltered(query)` is the single line that
 * tells them apart, and a shell that took one `empty` would leave every fork
 * to write that line — or not write it, which is the "Nothing here yet" on a
 * filtered list that `ux` names as the giving-up point of generic panels.
 *
 * **`loading` is the screen's first load, never a refetch.** A list that
 * already has rows and is fetching page two is `ready`: `DataTable` owns that
 * state and `InlineRefresh` is how it says so. A shell that went back to a
 * skeleton on every page change would take the filter bar away from an
 * operator in the middle of typing into it.
 *
 * **`partial` is deliberately absent.** The one thing that can be partial on a
 * list screen is a scope whose count did not arrive, and that is already
 * answered by omitting the count — a second, louder answer to a question the
 * count contract has closed quietly is how two answers drift apart.
 * `DetailShell` declares no `partial` either, for the same shape of reason.
 */
export type ListShellStatus = "loading" | "ready" | "empty" | "no-matches" | "error" | "forbidden";

export interface ListShellProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  status: ListShellStatus;
  /** What this list is called. Already translated. */
  title: React.ReactNode;
  /**
   * A glyph beside the title, usually the one the navigation uses for this
   * section. Decorative here — the heading names the page — so it is hidden
   * from the accessibility tree rather than described twice.
   */
  icon?: React.ReactNode;
  /** One line saying what the list is *for*, where the title does not. */
  description?: React.ReactNode;
  /**
   * The figures under it — how many there are, and how many of them want
   * something — as the caller's sentence. Muted and in tabular figures, so it
   * reads as a count of the list rather than a description of it.
   */
  meta?: React.ReactNode;
  /**
   * Beside the title rather than with `actions`: a phone's `⋯`, which belongs
   * on the title's line, not alone on a line under the description.
   */
  menu?: React.ReactNode;
  /**
   * `BreadcrumbCrumb[]` rather than a shape of its own.
   *
   * `DetailShell` declares `DetailCrumb` and maps it, which throws away the
   * per-crumb icon, the collapse and the siblings menu `Breadcrumb` has. A
   * second name for one thing is what this repo has invented four times, so
   * this passes the real type straight through.
   */
  breadcrumb?: BreadcrumbCrumb[];
  /**
   * The one action this page exists to offer, on its own at the inline end.
   *
   * A prop of its own rather than the last child of `actions`, because that is
   * the whole finding: a row of four undifferentiated buttons has no primary
   * action, and the structure is what stops one being assembled by accident.
   * Capability-filtered by the caller — client RBAC is UX and the caller holds
   * the session.
   */
  primaryAction?: React.ReactNode;
  /**
   * Whether `primaryAction` floats at the thumb's corner on a phone. Off where
   * something else on the screen already offers it there, such as a bottom
   * bar's own create button: it then stays in the header, as on a desk.
   */
  floatPrimary?: boolean;
  /**
   * Everything else the page can do. A slot, because one screen has four
   * controls and another has one.
   */
  actions?: React.ReactNode;
  /**
   * The subsets this list is read in. Omitted, no strip is drawn.
   *
   * Order is not honoured for query-borne scopes — see `orderScopes`.
   */
  scopes?: readonly ListScope[];
  /**
   * Which one is showing. Controlled, with no URL of its own.
   *
   * `DataTable`, `FilterBar` and `SavedViews` are all controlled for a reason
   * this shares: they have to render in a catalogue cell where there is no
   * route to write to, and twelve of them on one page would fight over one
   * parameter. `DetailShell` owns its `?tab=` because nothing else needs to
   * know it; a list's scope decides what is fetched, so the caller holds it
   * either way and a shell that also wrote it would make two owners of one
   * value.
   */
  scope?: string;
  onScopeChange?: (id: string) => void;
  /** Shaped like the list that is coming. A default is provided. */
  skeleton?: React.ReactNode;
  /**
   * There are no records at all, so the node that belongs here is the one that
   * creates the first. `Section` will not invent it.
   */
  empty?: React.ReactNode;
  /** The query matched nothing, so the node here is the one that widens it. */
  noMatches?: React.ReactNode;
  /** The normalised `AppError.message`. Never a raw exception. */
  errorMessage?: React.ReactNode;
  requestId?: string;
  /** A way on from `forbidden`: another workspace, or back. */
  recovery?: React.ReactNode;
  onRetry?: () => void;
  /** When the server asked to be asked again, in epoch milliseconds. */
  retryAt?: number;
  /** Whatever narrows and shows the records. See the note on the component. */
  children: React.ReactNode;
}

/**
 * The anatomy every page of records shares — and nothing a `DataTable` does.
 *
 * `DetailShell` is this for one record. Sixteen list screens supplied from two
 * products had the same parts above the table and no component held them, so
 * each of ours would have assembled a breadcrumb, a heading, a toolbar and a
 * scope strip by hand and they would have drifted.
 *
 * **The filter bar is a child, not a prop**, and that is the decision the
 * shape turns on. A shell that owned one would need `query`, `onQueryChange`,
 * `endpoint` and `filters` — at which point it is the list screen rather than
 * the page around it, and it is a fourth writer of a query that `FilterBar`,
 * `useListQueryUrl` and `SavedViews` already own between them. Two of the
 * sixteen screens have no bar at all. So `children` is where the narrowing and
 * the records both go: `SummaryStrip`, `FilterBar`, `BulkActionBar`,
 * `DataTable`, in whatever arrangement the screen wants.
 *
 * **The states are at the shell and the chrome is outside them.** The
 * breadcrumb, the heading, the actions and the scope strip describe the
 * *page*; they do not stop being true because the records failed to load, and
 * an operator whose list errored can still create a record and can still
 * switch to a scope that works.
 */
export function ListShell({
  status,
  title,
  icon,
  description,
  meta,
  menu,
  breadcrumb,
  primaryAction,
  floatPrimary = true,
  actions,
  scopes,
  scope,
  onScopeChange,
  skeleton,
  empty,
  noMatches,
  errorMessage,
  requestId,
  recovery,
  onRetry,
  retryAt,
  children,
  className,
  ...props
}: ListShellProps) {
  const t = useTranslations("lists");
  const headingId = React.useId();

  const ordered = React.useMemo(() => orderScopes(scopes ?? []), [scopes]);
  const { active, fellBack } = resolveScope(ordered, scope);

  if (fellBack && process.env.NODE_ENV !== "production") {
    throw new Error(
      `<ListShell scope="${scope ?? ""}"> names no declared scope. ` +
        `Available: ${ordered.map((one) => one.id).join(", ")}. ` +
        "A strip highlighting one list while the caller fetches another is invisible " +
        "until somebody notices the rows do not match the heading.",
    );
  }

  const forbidden = status === "forbidden";
  const body = forbidden ? (
    <ErrorState kind="forbidden" message={errorMessage} requestId={requestId} action={recovery} />
  ) : (
    <Section
      // `no-matches` is `empty` to `Section` — one implementation of the five
      // states, as the issue requires — and the split survives in which node
      // is handed over, which is the whole of what the two states differ by.
      status={status === "no-matches" ? "empty" : status}
      skeleton={skeleton ?? <ListSkeleton />}
      empty={status === "no-matches" ? noMatches : empty}
      errorMessage={errorMessage}
      requestId={requestId}
      onRetry={onRetry}
      retryAt={retryAt}
    >
      {children}
    </Section>
  );

  // Floats only while there are rows: an empty list's own state offers it.
  const floats = floatPrimary && Boolean(primaryAction) && !forbidden && status !== "empty";
  return (
    // `gap-6` because that is `DetailShell`'s, and the two shells stack the
    // same three blocks in the same order. An operator moving between a list
    // and a record should not be able to feel the difference — which is most
    // of the argument for having shells at all.
    // Everything under the shell sits beneath its `h1`, so a title inside
    // it — a card, an empty state, an alert — is an `h2`.
    <HeadingLevelProvider level={2}>
      <div
        {...props}
        className={cn(
          "flex flex-col gap-6",
          // Room under the last row, so the floating action never covers it.
          floats && "max-md:pb-16",
          className,
        )}
      >
        {breadcrumb && breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} />}

        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 flex-col gap-1 max-md:basis-full">
            <div className="flex items-start justify-between gap-2">
              <h1
                id={headingId}
                className="text-title-sm text-foreground font-semibold text-balance"
              >
                {icon && (
                  // Inside the heading, inline, and **not** in a tile.
                  // `interface-design`: a card around one glyph is a box rather
                  // than a group, and the accent on this page belongs to the
                  // primary action. The icon's job is recognition — the same
                  // glyph the navigation used to get here — not emphasis.
                  //
                  // `align-middle` rather than a margin, because the offset that
                  // centres a 20px glyph on a 30px heading is a function of the
                  // font's x-height and would be wrong the moment a fork changed
                  // the type scale. Measured before and after: `mt-0.5` beside
                  // the block left it 5px above the heading's optical centre.
                  // Inline also means it stays on the first line when a long
                  // title wraps, where centring on the block would float it into
                  // the middle of three lines.
                  <span
                    aria-hidden="true"
                    className="text-foreground-subtle me-2.5 inline-block align-middle *:size-5"
                  >
                    {icon}
                  </span>
                )}
                {title}
              </h1>
              {menu && !forbidden && <div className="shrink-0">{menu}</div>}
            </div>
            {description && (
              // `max-w-prose` so a description on a wide page is a line somebody
              // reads rather than a sentence spanning a 1600px window, and
              // `break-words` because a Persian description is routinely longer
              // than its English source.
              <p className="text-theme-sm text-foreground-muted max-w-prose break-words">
                {description}
              </p>
            )}
            {meta && (
              <p className="text-theme-sm text-foreground-subtle break-words tabular-nums">
                {meta}
              </p>
            )}
          </div>

          {/* A page that may not be read offers nothing to do on it. */}
          {!forbidden && (actions || primaryAction) && (
            // Two groups rather than one row: the secondaries sit tight at
            // `gap-2` and the primary is set off by the outer `gap-3`. That gap
            // is the visual half of the structural decision above — the
            // separation is a prop, and this is what the prop looks like.
            <div className="flex flex-wrap items-center gap-3">
              {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
              {/* On a phone it floats at the thumb's corner, above the bar —
                  unless the list is empty, where the empty state already offers
                  the same act in the middle of the page, and a second copy
                  floating over it is the same button twice. */}
              {primaryAction &&
                (floats ? (
                  <div className="page-action max-md:z-chrome">{primaryAction}</div>
                ) : (
                  primaryAction
                ))}
            </div>
          )}
        </header>

        {active && !forbidden ? (
          <Tabs
            value={active.id}
            onValueChange={onScopeChange}
            // Selecting a scope is a fetch, every time — `DetailShell`'s reason
            // one step stronger. Arrowing across five scopes must not fire five
            // requests.
            activationMode="manual"
          >
            <TabsList variant="page" aria-labelledby={headingId}>
              {ordered.map((one) => (
                <TabsTrigger key={one.id} value={one.id}>
                  {isQueryBorne(one) && (
                    <ListFilter aria-hidden="true" className="size-3.5 shrink-0" />
                  )}
                  {one.label}
                  {one.count !== undefined && (
                    // The count convention `DetailShell` set: subdued, in
                    // tabular figures, after the label. Through `NumberValue`
                    // rather than as a node, so a five-figure count is `12K` to
                    // the eye and `12,480` to a screen reader, and so it is
                    // formatted for the reader's locale at all — a bare `12` is
                    // wrong under `fa`. `TabsTrigger` already sets `gap-2`;
                    // `DetailShell`'s extra `ms-1.5` predates that and putting
                    // both would leave 14px between a label and its own count.
                    <NumberValue value={one.count} className={TAB_COUNT_CLASS} />
                  )}
                  {isQueryBorne(one) && <span className="sr-only">{t("scope-from-query")}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
            {/* One panel, not one per scope. The scopes do not hold different
                content; they ask for different rows into the same region, and a
                panel per scope would be five copies of a table of which four are
                wrong. `value` follows the active scope so this is always the
                selected panel, which is what gives it a `tabpanel` role and a
                name from the tab above it. */}
            <TabsContent value={active.id}>{body}</TabsContent>
          </Tabs>
        ) : (
          body
        )}
      </div>
    </HeadingLevelProvider>
  );
}

/**
 * Shaped like the list that is coming rather than a spinner in a box — the
 * rule `SummaryStrip` and `DashboardGrid` both follow, so the page does not
 * jump when the rows land.
 */
function ListSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-10 w-28" />
      </div>
      <div className="border-border divide-border rounded-surface divide-y border">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex items-center gap-3 p-3">
            <Skeleton className="rounded-control size-8 shrink-0" />
            <Skeleton className="h-4 min-w-0 flex-1" />
            <Skeleton className="h-4 w-14 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
