"use client";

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
import { NativeSelect } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StatusChip } from "@/components/ui/status-chip";
import type { ColumnPreferences } from "@/hooks/useTablePreferences";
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
  /** One seam, two implementations — a server store or the local one. */
  store: SavedViewStore;
  /** Refetch after a mutation. The component owns no list of its own. */
  onChanged: () => void;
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
  className,
  ...props
}: SavedViewsProps) {
  const t = useTranslations("views");
  const [name, setName] = React.useState("");
  const [scope, setScope] = React.useState<SavedViewScope>("PRIVATE");
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<SavedView | null>(null);

  const active = views.find((view) => view.id === activeId) ?? null;
  const dirty = active ? isViewDirty(active, query, columns) : false;

  const create = async () => {
    if (!name.trim()) return;
    setSaving(true);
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
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!active) return;
    setSaving(true);
    try {
      await store.update(active.id, { state: captureView(query, columns) });
      onChanged();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div {...props} className={cn("flex flex-wrap items-center gap-2", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline">
            {active ? active.name : t("no-view")}
            {dirty && (
              // The whole point of AC 6: an operator must never wonder whether
              // what they are looking at is what they saved.
              <StatusChip tone="warning" size="sm">
                {t("modified")}
              </StatusChip>
            )}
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

      {dirty && active && (
        <>
          {/* Save or discard, both offered. An indicator with only one way out
              is a nag rather than a choice. */}
          <Button
            size="sm"
            variant="outline"
            loading={saving}
            disabled={!active.mine}
            onClick={save}
          >
            {t("save-changes")}
          </Button>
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

      <Popover>
        <PopoverTrigger asChild>
          <Button size="sm" variant="ghost">
            {t("save-as")}
          </Button>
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
          <Button size="sm" loading={saving} disabled={!name.trim()} onClick={create}>
            {t("save")}
          </Button>
        </PopoverContent>
      </Popover>

      {active?.mine && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost" aria-label={t("manage", { view: active.name })}>
              …
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem
              disabled={active.isDefault}
              onSelect={() => void store.setDefault(active.id).then(onChanged)}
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
            void store.remove(view.id).then(() => {
              onChanged();
              if (view.id === activeId) onApply(null);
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
