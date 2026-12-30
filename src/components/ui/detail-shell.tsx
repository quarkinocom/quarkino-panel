"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import * as React from "react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { StatusChip, type StatusTone } from "@/components/ui/status-chip";
import { TAB_COUNT_CLASS, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HeadingLevelProvider } from "@/components/ui/heading-level";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type { AppError } from "@/lib/api/app-error";

export interface DetailTab {
  /** Also the value that goes in the URL, so keep it short and stable. */
  id: string;
  /** Already translated. */
  label: string;
  content: React.ReactNode;
  /** A count beside the label — "Activity 12". Rendered with tabular figures. */
  badge?: React.ReactNode;
}

/** Another page, drawn after the tabs as one would be, that leads away rather than switching. */
export interface DetailLink {
  id: string;
  /** Already translated. */
  label: string;
  href: string;
}

export interface DetailCrumb {
  label: string;
  /** Omitted on the last crumb, which is where you already are. */
  href?: string;
}

export type DetailStatus =
  "loading" | "ready" | "error" | "not-found" | "forbidden" | "switched-off" | "run-elsewhere";

export interface DetailShellProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  status: DetailStatus;
  /** What this record is called. */
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Where the record has got to. `StatusChip`'s tones, never a domain word. */
  state?: { tone: StatusTone; label: string };
  /**
   * The record's other chips, beside the title after `state`: every chip of a
   * record sits on the title's line, as the boards draw them, not in the line
   * under it.
   */
  chips?: React.ReactNode;
  /**
   * Home → List → Record. The list crumb is what the operator uses to go back,
   * so it should carry the list's own query — see `listHref`.
   */
  breadcrumb?: DetailCrumb[];
  /**
   * Buttons. **Capability-filtered by the caller**, because client RBAC is UX
   * and the caller is the one holding the session. Destructive ones use
   * `ConfirmDialog`, which names the subject and states the count.
   */
  actions?: React.ReactNode;
  /**
   * Drawn beside the title rather than with `actions`: a phone's `⋯`, which
   * belongs on the title's line, not on a line of its own under the subtitle.
   */
  menu?: React.ReactNode;
  tabs: DetailTab[];
  /**
   * Other pages beside the tabs. Links and not tabs, outside the tab list: a
   * tab shows something here, and these go somewhere else.
   */
  links?: DetailLink[];
  /** Facts about the record rather than its content: who, when, which version. */
  metadata?: React.ReactNode;
  error?: AppError | null;
  onRetry?: () => void;
  /** Shown instead of the tabs for `not-found` and `forbidden` — usually a way back. */
  recovery?: React.ReactNode;
  /**
   * Which search param carries the tab. A prop rather than a constant because
   * two shells on one page would otherwise fight over `?tab=`.
   */
  tabParam?: string;
}

/**
 * The anatomy every record page in both products shares.
 *
 * A header that says which record this is, an action area, tabs across its
 * aspects, and an optional column of facts about it. Building it once means a
 * fork's detail screens are configuration rather than layout, and — the part
 * that matters more — that they are all the *same* layout, so an operator who
 * learns one has learned forty.
 *
 * **The states are handled here, not per tab.** A record that failed to load
 * has no aspects to show, and four tabs each rendering their own error is four
 * chances to word it differently.
 */
export function DetailShell({
  status,
  title,
  subtitle,
  state,
  chips,
  breadcrumb,
  actions,
  menu,
  tabs,
  links = [],
  metadata,
  error,
  onRetry,
  recovery,
  tabParam = "tab",
  className,
  ...props
}: DetailShellProps) {
  const router = useRouter();
  const locale = useLocale();
  const params = useSearchParams();

  /**
   * The tab lives in a search param rather than a route segment.
   *
   * A shell cannot own a route segment — that is the caller's file layout, and
   * a base that required one would dictate every fork's directory structure.
   * A param is addressable, survives a reload, and is one `replace` away from
   * being shareable.
   */
  const requested = params.get(tabParam);
  const active = tabs.some((tab) => tab.id === requested) ? requested! : tabs[0]?.id;

  const selectTab = (next: string) => {
    const search = new URLSearchParams(params.toString());
    if (next === tabs[0]?.id) search.delete(tabParam);
    else search.set(tabParam, next);
    const query = search.toString();
    // `replace`, not `push`: switching tabs is not a place in history an
    // operator wants to walk back through one at a time, and it would put
    // four entries between them and the list they came from.
    router.replace(query ? `?${query}` : "?", { scroll: false });
  };

  return (
    // Everything under the shell sits beneath its `h1`, so a title inside
    // it — a card, an empty state, an alert — is an `h2`.
    <HeadingLevelProvider level={2}>
      <div {...props} className={cn("flex flex-col gap-6", className)}>
        {breadcrumb && breadcrumb.length > 0 && (
          // Below `lg` the shell's top bar is the way back, and a trail under
          // it would be a second header saying the same.
          <div className="max-lg:hidden">
            {/* Through `Breadcrumb` rather than a trail of its own: a private copy
                named its landmark after the record, or not at all when `title` was a
                node, and its links had no `focus-visible` ring. */}
            <Breadcrumb
              items={breadcrumb.map((crumb, index) => ({
                key: `${crumb.label}-${index}`,
                label: crumb.label,
                href: crumb.href,
              }))}
            />
          </div>
        )}

        <header className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start md:justify-between">
          {/* The whole width on a phone, so a subtitle does not strand its last word. */}
          <div className="flex min-w-0 flex-col gap-2 md:flex-1">
            {status === "loading" ? (
              <Skeleton className="h-8 w-64" />
            ) : (
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  {/* Wraps rather than truncates. A record's name is how an
                      operator knows they are on the right page, and an ellipsis
                      in the middle of it is the one place that is not acceptable. */}
                  <h1 className="text-title-sm text-foreground font-semibold text-balance">
                    {title}
                  </h1>
                  {state && <StatusChip tone={state.tone}>{state.label}</StatusChip>}
                  {chips}
                </div>
                {menu && status === "ready" && <div className="shrink-0">{menu}</div>}
              </div>
            )}
            {subtitle && status !== "loading" && (
              <p className="text-theme-sm text-foreground-muted">{subtitle}</p>
            )}
          </div>
          {actions && status === "ready" && (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          )}
        </header>

        {status === "error" && (
          <ErrorState
            message={error?.message}
            requestId={error?.requestId}
            retryAt={error?.retryAt}
            onRetry={onRetry}
          />
        )}
        {status === "not-found" && <ErrorState kind="not-found" action={recovery} />}
        {status === "switched-off" && <ErrorState kind="switched-off" action={recovery} />}
        {status === "run-elsewhere" && <ErrorState kind="run-elsewhere" action={recovery} />}
        {status === "forbidden" && (
          // Not a generic error, and this is the page a 403 actually arrives on.
          // Telling an operator to retry something that will refuse them again
          // wastes their time and teaches them the panel is unreliable.
          <ErrorState kind="forbidden" message={error?.message} action={recovery} />
        )}

        {status === "loading" && (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-9 w-72 max-w-full" />
            <SkeletonText lines={4} />
          </div>
        )}

        {status === "ready" && (
          <div
            className={cn("flex flex-col gap-6", metadata && "lg:flex-row lg:items-start lg:gap-8")}
          >
            <div className="min-w-0 flex-1">
              <Tabs
                value={active}
                onValueChange={selectTab}
                // Selecting a tab on a detail page usually costs a fetch, and
                // `Tabs` was built with this exactly for here: arrow keys move
                // through the list without loading four tabs on the way past.
                activationMode="manual"
              >
                <div className={cn(links.length > 0 && "flex flex-wrap items-end gap-2 md:gap-0")}>
                  <TabsList variant="page" className={cn(links.length > 0 && "min-w-0")}>
                    {tabs.map((tab) => (
                      <TabsTrigger key={tab.id} value={tab.id}>
                        {tab.label}
                        {tab.badge !== undefined && (
                          <span className={cn(TAB_COUNT_CLASS, "ms-1.5 tabular-nums")}>
                            {/* A count is the common badge, and a number has to be
                              written in the reader's digits; anything
                              else a caller hands over is drawn as it is. */}
                            {typeof tab.badge === "number"
                              ? formatNumber(tab.badge, { locale })
                              : tab.badge}
                          </span>
                        )}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {links.length > 0 && (
                    // The same line under them as under the tabs, carried to the end.
                    <ul className="md:border-border-strong flex grow flex-wrap gap-2 md:gap-6 md:border-b md:ps-6">
                      {links.map((link) => (
                        <li key={link.id}>
                          <Link
                            href={link.href}
                            className={cn(
                              "text-theme-sm text-foreground-muted hover:text-foreground inline-flex items-center gap-1.5 font-medium whitespace-nowrap",
                              "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
                              "max-md:bg-surface max-md:rounded-chip max-md:border-border-strong max-md:min-h-10 max-md:border max-md:px-4",
                              "md:px-1 md:py-3",
                            )}
                          >
                            {link.label}
                            <ArrowUpRight aria-hidden className="size-3.5 rtl:-scale-x-100" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {tabs.map((tab) => (
                  <TabsContent key={tab.id} value={tab.id} className="pt-5">
                    {tab.content}
                  </TabsContent>
                ))}
              </Tabs>
            </div>

            {/*
              The record first and its metadata second, **in the document** —
              which is the order a keyboard and a screen reader get, and the
              only one there is. It used to be the other way round with
              `lg:flex-row-reverse` putting it right on a wide screen, so focus
              and reading visited the side column before the record everywhere
              the panel is used most.

              On a phone the block goes *above* the tabs rather than being
              squeezed into a sidebar — `responsive`'s reshape rather than
              shrink, because who-and-when is what an operator checks first on a
              small screen. That is `max-lg:order-first`, a visual move, so on a
              phone the two orders part. The document keeps the record first
              deliberately: the record is what the page is, and the `<aside>` is
              a complementary landmark a screen reader can jump straight to,
              where a record behind a column of metadata is reached only by
              reading past it.
            */}
            {metadata && (
              <aside className="border-border bg-surface rounded-surface flex flex-col gap-3 border p-4 max-lg:order-first lg:w-72 lg:shrink-0">
                {metadata}
              </aside>
            )}
          </div>
        )}
      </div>
    </HeadingLevelProvider>
  );
}
