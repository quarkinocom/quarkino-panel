"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { moveColumn, type ColumnPreferences } from "@/hooks/useTablePreferences";
import { cn } from "@/lib/cn";

/**
 * What `ColumnPicker` opens: every column, ticked or not, in its order, with
 * its moves. Its own chunk, loaded the first time the picker is opened, so a
 * list's first paint carries only the button.
 */
export default function ColumnPickerMenu({
  columns,
  preferences,
  onChange,
  lockedId,
  hidden,
}: {
  columns: readonly { id: string; header: string }[];
  preferences: ColumnPreferences;
  onChange: (next: ColumnPreferences) => void;
  lockedId?: string;
  /** Resolved by the picker, which counts them on its button. */
  hidden: ReadonlySet<string>;
}) {
  const t = useTranslations("tables.data");
  const [dragging, setDragging] = React.useState<string | null>(null);

  // A stored order is partial by design — it names what was moved. The list
  // shown here has to be complete, so the unnamed columns are appended.
  const order = React.useMemo(() => {
    const declared = columns.map((column) => column.id);
    const stored = (preferences.order ?? []).filter((id) => declared.includes(id));
    return [...stored, ...declared.filter((id) => !stored.includes(id))];
  }, [columns, preferences.order]);

  const byId = new Map(columns.map((column) => [column.id, column]));

  const setHidden = (id: string, isHidden: boolean) => {
    const next = new Set(hidden);
    if (isHidden) next.add(id);
    else next.delete(id);
    onChange({ ...preferences, hidden: [...next] });
  };

  const move = (id: string, delta: number) =>
    onChange({ ...preferences, order: moveColumn(order, id, delta) });

  const dropOn = (targetId: string) => {
    if (!dragging || dragging === targetId) return;
    const next = order.filter((id) => id !== dragging);
    next.splice(order.indexOf(targetId), 0, dragging);
    onChange({ ...preferences, order: next });
    setDragging(null);
  };

  return (
    <>
      <ul className="flex flex-col">
        {order.map((id, index) => {
          const column = byId.get(id);
          if (!column) return null;
          const locked = id === lockedId;
          return (
            <li
              key={id}
              draggable
              onDragStart={() => setDragging(id)}
              onDragEnd={() => setDragging(null)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => dropOn(id)}
              className={cn(
                "hover:bg-surface-raised rounded-item flex items-center gap-2 px-2 py-1.5",
                dragging === id && "opacity-50",
              )}
            >
              <Checkbox
                checked={!hidden.has(id)}
                disabled={locked}
                onCheckedChange={(checked) => setHidden(id, checked !== true)}
                aria-label={column.header}
              />
              <span className="text-theme-sm text-foreground min-w-0 flex-1 truncate">
                {column.header}
              </span>
              <MoveButton
                disabled={index === 0}
                onClick={() => move(id, -1)}
                label={t("move-up", { column: column.header })}
                up
              />
              <MoveButton
                disabled={index === order.length - 1}
                onClick={() => move(id, 1)}
                label={t("move-down", { column: column.header })}
              />
            </li>
          );
        })}
      </ul>
      <Button size="sm" variant="ghost" className="mt-1 w-full" onClick={() => onChange({})}>
        {t("columns-reset")}
      </Button>
    </>
  );
}

function MoveButton({
  disabled,
  onClick,
  label,
  up,
}: {
  disabled: boolean;
  onClick: () => void;
  label: string;
  up?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-item flex h-6 w-6 items-center justify-center transition-colors focus-visible:outline-2 disabled:opacity-30"
    >
      {/* Up and down are not reading directions, so this does not mirror. */}
      <svg
        className={cn("h-3.5 w-3.5", !up && "rotate-180")}
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 9.5v-7M3 5.5 6 2.5l3 3" />
      </svg>
    </button>
  );
}
