"use client";

import { Check, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { LAYOUT_MAX_WIDGETS, type WidgetCatalogEntry } from "@/lib/dashboard/types";

/**
 * What this operator may put on their dashboard, and what is already there.
 *
 * Five decisions rather than a layout, and the first one is what the component
 * deliberately does *not* do.
 *
 * ## The server filters. This adds no filtering of its own.
 *
 * A widget this operator may not have is **absent**, not disabled: `capability`
 * is on the entry and the server has already applied it. Filtering again here
 * would let *what is offered* and *what is permitted* drift apart with nothing
 * in the UI ever revealing it — and it is the rule this base already states,
 * that **client RBAC is UX and server RBAC is security**. Doing the same
 * filtering in both places makes neither of them trustworthy.
 *
 * ## Grouped by category, in the order the server sent them
 *
 * Not sorted. The ordering is an editorial decision belonging to whoever
 * defined the widgets, and `category` is a **grouping label for humans, never
 * used for logic** — `kind` is the axis that decides anything. A `stat` can sit
 * in any category and a category holds many kinds.
 *
 * ## Already-added widgets stay in the list
 *
 * They say so and offer removal rather than disappearing. The panel doubles as
 * the inventory, and a widget that vanishes the moment it is added leaves the
 * operator wondering whether it worked.
 */
export interface WidgetPickerProps extends React.ComponentPropsWithoutRef<"div"> {
  /** `GET /admin/dashboard/widgets`, in the order it arrived. Already capability-filtered. */
  entries: readonly WidgetCatalogEntry[];
  /** Keys already on the dashboard. */
  added: readonly string[];
  onAdd: (entry: WidgetCatalogEntry) => void;
  onRemove: (key: string) => void;
  /**
   * Whether this widget has stored settings — the only thing removing it can
   * lose. Omit and removal is treated as lossless, which it is for a widget
   * nobody has configured.
   */
  hasSettings?: (key: string) => boolean;
  loading?: boolean;
  /** The catalogue itself failed to load. Distinct from an empty one. */
  error?: boolean;
  onRetry?: () => void;
  /** The contract's cap. Defaults to the layout body's own `maxItems`. */
  max?: number;
}

export function WidgetPicker({
  entries,
  added,
  onAdd,
  onRemove,
  hasSettings,
  loading,
  error,
  onRetry,
  max = LAYOUT_MAX_WIDGETS,
  className,
  ...props
}: WidgetPickerProps) {
  const t = useTranslations("dashboard.picker");
  const [confirming, setConfirming] = React.useState<WidgetCatalogEntry | null>(null);
  const addedSet = React.useMemo(() => new Set(added), [added]);
  const full = added.length >= max;

  if (loading) {
    return (
      <div {...props} className={cn("flex flex-col gap-3", className)}>
        <Skeleton className="h-4 w-24" />
        <SkeletonText lines={3} />
      </div>
    );
  }

  if (error) {
    return (
      <div {...props} className={className}>
        <ErrorState title={t("failed")} message={t("failed-body")} onRetry={onRetry} />
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div {...props} className={className}>
        {/*
          Deliberately **not** an `EmptyState`, and the decision is worth its
          own paragraph because the obvious move is to add a variant.

          `EmptyState.action` is required *in the type*, and the comment on it
          says why: "an empty list is a place to put the button that fills it"
          survives review roughly once and survives forever if the alternative
          does not compile. An opt-out variant would weaken that rule for every
          caller in order to serve one — the escape hatch this repo already
          refused to write for empty snapshots.

          And this is not an empty list. "No cards are available to your access
          level" is a **permanent fact about this operator**, not a space
          waiting to be filled: there is nothing they can do about their own
          role, and offering them a button would be the lie. A sentence stating
          a condition is an `Alert` — which is what `Card`'s own
          `whenNotToUse` already says, one component over.
        */}
        <Alert variant="info" title={t("none-title")} message={t("none-body")} />
      </div>
    );
  }

  // Grouped in arrival order, and the groups themselves in the order their
  // first member arrived. `Map` preserves insertion order, so this is the
  // server's ordering twice over rather than a sort nobody asked for.
  const groups = new Map<string, WidgetCatalogEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.category);
    if (group) group.push(entry);
    else groups.set(entry.category, [entry]);
  }

  return (
    <div {...props} className={cn("flex flex-col gap-5", className)}>
      {/* Stated before it is hit, never discovered as a 400 after clicking. */}
      {full && (
        <Alert variant="warning" title={t("full-title")} message={t("full-body", { max })} />
      )}

      {[...groups].map(([category, group]) => (
        <section key={category} aria-labelledby={`widget-group-${category}`}>
          {/* The category, the title and the description are all the server's
              own text, already localised — and a Persian panel may perfectly
              well list a widget named in English. Without `dir="auto"` such a
              string inherits the page's direction and its trailing punctuation
              jumps to the front, which no gate here can see. */}
          <h3
            id={`widget-group-${category}`}
            dir="auto"
            className="text-theme-xs text-foreground-subtle mb-2 font-medium"
          >
            {category}
          </h3>
          <ul className="flex flex-col gap-2">
            {group.map((entry) => {
              const on = addedSet.has(entry.key);
              return (
                <li
                  key={entry.key}
                  className="border-border bg-surface rounded-panel flex items-start gap-3 border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p dir="auto" className="text-theme-sm text-foreground font-medium">
                      {entry.title}
                    </p>
                    {entry.description && (
                      <p dir="auto" className="text-theme-xs text-foreground-subtle">
                        {entry.description}
                      </p>
                    )}
                    {on && (
                      <p className="text-theme-xs text-foreground-muted mt-1 flex items-center gap-1">
                        <Check aria-hidden="true" className="size-3.5" />
                        {t("on-dashboard")}
                      </p>
                    )}
                  </div>
                  {on ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={t("remove", { widget: entry.title })}
                      onClick={() =>
                        // A confirmation on a lossless action trains people to
                        // click through the ones that matter. Removing a widget
                        // nobody configured loses nothing — it is one click to
                        // put back, and the panel it is removed from is the
                        // panel that puts it back.
                        hasSettings?.(entry.key) ? setConfirming(entry) : onRemove(entry.key)
                      }
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={full}
                      aria-label={t("add", { widget: entry.title })}
                      onClick={() => onAdd(entry)}
                    >
                      <Plus aria-hidden="true" className="size-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        tone="danger"
        title={t("confirm-title")}
        description={t("confirm-body", { widget: confirming?.title ?? "" })}
        confirmLabel={t("confirm-remove")}
        cancelLabel={t("cancel")}
        onConfirm={() => {
          if (confirming) onRemove(confirming.key);
          setConfirming(null);
        }}
      />
    </div>
  );
}
