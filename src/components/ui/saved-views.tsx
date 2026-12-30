"use client";

import { Lock, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NumberValue } from "@/components/ui/number-value";
import { NativeSelect } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { TAB_COUNT_CLASS } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import type { ColumnPreferences } from "@/hooks/useTablePreferences";
import { isAppError } from "@/lib/api/app-error";
import type { ListQuery } from "@/lib/api/list-query";
import { cn } from "@/lib/cn";
import {
  captureView,
  isViewDirty,
  restoreView,
  type SavedView,
  type SavedViewScope,
  type SavedViewStore,
} from "@/lib/views/saved-view";

export interface SavedViewsProps extends Omit<React.ComponentPropsWithoutRef<"div">, "onSelect"> {
  /** Which resource's views these are. The base names none. */
  resource: string;
  views: readonly SavedView[];
  /** The id in the URL, so a view is linkable. `null` is "no view". */
  activeId: string | null;
  query: ListQuery;
  columns?: ColumnPreferences;
  /**
   * Applying is the caller's, deliberately: it owns the query and the URL, so
   * it calls `restoreView` and writes both. A component that applied the view
   * itself would need to know where the query lives, which is the thing every
   * other piece of this layer avoids knowing.
   */
  onApply: (view: SavedView | null) => void;
  /**
   * One seam, two implementations — a server store or the local one. Left out,
   * the tabs are only what the screen ships, and nothing offers to save one.
   */
  store?: SavedViewStore;
  /** Refetch after a mutation. The component owns no list of its own. */
  onChanged: () => void;
  /**
   * `menu` puts the views behind one button; `tabs` lays them out in a row
   * above the list, the way an operator who switches between them all day
   * wants them.
   */
  layout?: "menu" | "tabs";
  /**
   * Whether the views have come. Neither waiting nor a failure stops the list
   * below: the list is the work, and the views are a shortcut to it.
   */
  status?: "ready" | "loading" | "error";
  /** Asks for the views again, after `status: "error"`. */
  onRetry?: () => void;
  /**
   * How many rows each view answers, by id, shown on its tab. They may come
   * after the views; a view with no number here, or `null`, shows none,
   * never a 0 it was not given.
   */
  counts?: Readonly<Record<string, number | null>>;
  /**
   * How many rows the whole list has, on the "all" tab, once it is known.
   * Unknown is no number, as for a view.
   */
  total?: number | null;
  /** The "all" tab by another name, already translated: a list that opens on a part of its rows. */
  allLabel?: string;
}

const SCOPES: SavedViewScope[] = ["PRIVATE", "ROLE", "ALL"];

/**
 * The views an operator saved, and whether the screen still matches one.
 *
 * Everything that mutates goes through the `store`, which is either Quarkino's
 * endpoints or a local one, for a backend with no saved-views API. The screen cannot tell the difference — except in the one place it
 * must: a local store says so, because a view an operator believes is shared
 * with their team and is actually on their laptop is work they will lose.
 *
 * Owner-only mutation comes from the server's own `mine` on each view rather
 * than from an identity comparison here. Client RBAC is UX: this hides Edit,
 * and the server refuses regardless.
 */
export function SavedViews({
  resource,
  views,
  activeId,
  query,
  columns,
  onApply,
  store,
  onChanged,
  layout = "menu",
  status = "ready",
  onRetry,
  counts,
  total,
  allLabel,
  className,
  ...props
}: SavedViewsProps) {
  const t = useTranslations("views");
  const [name, setName] = React.useState("");
  const [refusal, setRefusal] = React.useState<string | null>(null);
  const [scope, setScope] = React.useState<SavedViewScope>("PRIVATE");
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<SavedView | null>(null);
  const toast = useToast();

  /** A change to a view, with a refusal said rather than lost. */
  const change = async (work: () => Promise<unknown>) => {
    try {
      await work();
      onChanged();
      return true;
    } catch (error) {
      toast({
        title: isAppError(error) ? error.message : t("not-changed"),
        variant: "error",
        requestId: isAppError(error) ? error.requestId : undefined,
      });
      return false;
    }
  };

  const active = views.find((view) => view.id === activeId) ?? null;
  const dirty = active ? isViewDirty(active, query, columns) : false;

  const create = async () => {
    if (!store || !name.trim()) return;
    setSaving(true);
    setRefusal(null);
    try {
      const created = await store.create({
        resource,
        name: name.trim(),
        state: captureView(query, columns),
        scope,
        isDefault: false,
      });
      setName("");
      onChanged();
      onApply(created);
    } catch (error) {
      // A name already taken, a view too big: said where the name was typed.
      setRefusal(isAppError(error) ? error.message : t("not-saved"));
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!store || !active) return;
    setSaving(true);
    try {
      await change(() => store.update(active.id, { state: captureView(query, columns) }));
    } finally {
      setSaving(false);
    }
  };

  const modified = dirty && (
    // The whole point of AC 6: an operator must never wonder whether what they
    // are looking at is what they saved.
    <StatusChip tone="warning" size="sm">
      {t("modified")}
    </StatusChip>
  );

  if (status === "loading") {
    return (
      <div
        {...props}
        role="status"
        aria-label={t("loading")}
        className={cn("flex flex-wrap items-center gap-2", className)}
      >
        <Skeleton className="rounded-item h-9 w-24" />
        <Skeleton className="rounded-item h-9 w-28" />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div {...props} className={cn("flex flex-wrap items-center gap-2", className)}>
        <p className="text-theme-sm text-foreground-muted">{t("failed")}</p>
        {onRetry && (
          <Button size="sm" variant="ghost" onClick={onRetry}>
            {t("retry")}
          </Button>
        )}
      </div>
    );
  }

  const saveAs = store && (
    <Popover>
      <PopoverTrigger asChild>
        {layout === "tabs" ? (
          // A small dashed chip at the end of the strip, as the board draws
          // it: one more thing to do with the tabs, not a tab itself.
          <Button
            size="sm"
            variant="ghost"
            // The board's chip is a line of small words, not a button's height:
            // a coarse pointer still gets the floor every button has.
            className="border-border-strong text-foreground-muted rounded-chip text-theme-xs my-1 shrink-0 gap-1 self-center border border-dashed px-2.5 py-1"
          >
            <Plus aria-hidden className="size-3.5" />
            {t("save-this")}
          </Button>
        ) : (
          <Button size="sm" variant="ghost">
            {t("save-as")}
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="flex w-72 flex-col gap-2 p-3" label={t("save-as")}>
        <Input
          value={name}
          placeholder={t("name")}
          aria-label={t("name")}
          onChange={(event) => setName(event.target.value)}
        />
        {store.shared ? (
          <NativeSelect
            aria-label={t("scope")}
            value={scope}
            onChange={(event) => setScope(event.target.value as SavedViewScope)}
            className="h-10 ps-3 pe-9 text-sm"
          >
            {SCOPES.map((option) => (
              <option key={option} value={option}>
                {t(`scope-${option}`)}
              </option>
            ))}
          </NativeSelect>
        ) : (
          // Not hidden, and not a scope selector that lies. A store with
          // nowhere to share to says where the view is going to live.
          <p className="text-theme-xs text-foreground-subtle">{t("local-only")}</p>
        )}
        {refusal && (
          <p role="alert" className="text-theme-xs text-danger-strong">
            {refusal}
          </p>
        )}
        <Button size="sm" loading={saving} disabled={!name.trim()} onClick={create}>
          {t("save")}
        </Button>
      </PopoverContent>
    </Popover>
  );

  const picker =
    layout === "tabs" ? (
      // Buttons that say which is pressed, not tabs: there is one list under
      // them, and choosing a view changes what it asks rather than which
      // panel is shown.
      <div
        role="group"
        aria-label={t("group-label")}
        // A strip under a line on a wide screen; on a phone, pills that
        // scroll sideways, the chosen one filled, as `Tabs`' page variant.
        // `relative` so a pill's hidden words (the padlock's "Only me") are
        // placed, and clipped, inside the scroller: an `sr-only` span is
        // absolute, and against an ancestor outside it widened the page.
        className="no-scrollbar md:border-border-strong relative flex max-w-full min-w-0 flex-1 basis-64 gap-2 overflow-x-auto md:gap-6 md:border-b"
      >
        {[null, ...views].map((view) => {
          const pressed = view ? view.id === active?.id : active === null;
          const count = view ? counts?.[view.id] : total;
          return (
            <button
              key={view?.id ?? ""}
              type="button"
              aria-pressed={pressed}
              onClick={() => onApply(view)}
              className={cn(
                "group/tab text-theme-sm relative inline-flex min-h-10 shrink-0 items-center gap-1.5",
                "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
                "max-md:rounded-chip max-md:border max-md:px-4",
                "md:-mb-px md:border-b-2 md:px-1 md:py-2.5",
                pressed
                  ? "max-md:bg-foreground max-md:text-surface md:border-primary md:text-primary-strong font-medium max-md:border-transparent"
                  : "text-foreground-muted hover:text-foreground max-md:bg-surface max-md:border-border-strong md:border-transparent",
              )}
            >
              <span className="max-w-48 truncate">{view ? view.name : (allLabel ?? t("all"))}</span>
              {view?.scope === "PRIVATE" && (
                <>
                  <Lock aria-hidden className="size-3.5 shrink-0" />{" "}
                  <span className="sr-only">{t("scope-PRIVATE")}</span>
                </>
              )}
              {view?.isDefault && (
                <>
                  {" "}
                  <span className="text-theme-xs text-foreground-subtle">{t("default")}</span>
                </>
              )}
              {typeof count === "number" && (
                <>
                  {" "}
                  <NumberValue
                    value={count}
                    className={cn(TAB_COUNT_CLASS, pressed && "max-md:text-inherit")}
                  />
                </>
              )}
            </button>
          );
        })}
        {saveAs}
      </div>
    ) : (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline">
            {active ? active.name : t("no-view")}
            {modified}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64">
          <DropdownMenuItem onSelect={() => onApply(null)}>{t("no-view")}</DropdownMenuItem>
          {views.map((view) => (
            <DropdownMenuItem key={view.id} onSelect={() => onApply(view)}>
              <span className="min-w-0 flex-1 truncate">{view.name}</span>
              {view.isDefault && (
                <span className="text-theme-xs text-foreground-subtle">{t("default")}</span>
              )}
              {view.scope !== "PRIVATE" && (
                <span className="text-theme-xs text-foreground-subtle">
                  {t(`scope-${view.scope}`)}
                </span>
              )}
            </DropdownMenuItem>
          ))}
          {views.length === 0 && <DropdownMenuItem disabled>{t("none-saved")}</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    );

  return (
    <div {...props} className={cn("flex flex-wrap items-center gap-2", className)}>
      {picker}
      {layout === "tabs" && modified}

      {dirty && active && (
        <>
          {/* Save or discard, both offered. An indicator with only one way out
              is a nag rather than a choice. */}
          {store && (
            <Button
              size="sm"
              variant="outline"
              loading={saving}
              disabled={!active.mine}
              onClick={save}
            >
              {t("save-changes")}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onApply(active)}
            // Discard *is* re-applying the view, which is why restoring always
            // lands on page 1 — anything else would discard the changes and
            // leave the operator somewhere arbitrary.
          >
            {t("discard")}
          </Button>
        </>
      )}

      {layout === "menu" && saveAs}

      {active?.mine && store && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost" aria-label={t("manage", { view: active.name })}>
              …
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem
              disabled={active.isDefault}
              onSelect={() => void change(() => store.setDefault(active.id))}
            >
              {t("make-default")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDeleting(active)}>{t("delete")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          tone="danger"
          title={t("delete")}
          // Names what goes, per `ux`: "Delete 47 records" beats "Are you sure?".
          description={t("delete-body", { view: deleting.name })}
          confirmLabel={t("delete")}
          cancelLabel={t("cancel")}
          onConfirm={() => {
            const view = deleting;
            setDeleting(null);
            void change(() => store!.remove(view.id)).then((done) => {
              if (done && view.id === activeId) onApply(null);
            });
          }}
        />
      )}
    </div>
  );
}

/**
 * The view a screen should open with, when the URL names none.
 *
 * `isDefault` is per audience on the server, so more than one can come back —
 * the operator's own wins over a role's, which wins over everyone's. Without
 * an order, whichever the list happened to return first would be applied, and
 * an operator's own default is the one they meant.
 */
export function defaultViewFor(views: readonly SavedView[]): SavedView | null {
  const rank: Record<SavedViewScope, number> = { PRIVATE: 0, ROLE: 1, ALL: 2 };
  const [chosen] = views
    .filter((view) => view.isDefault)
    .sort((a, b) => rank[a.scope] - rank[b.scope]);
  return chosen ?? null;
}

export { restoreView };
