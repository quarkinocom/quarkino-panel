"use client";
import { Settings, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SortableList } from "@/components/ui/sortable-list";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WidgetPicker } from "@/components/ui/widget-picker";
import { WidgetSettings } from "@/components/ui/widget-settings";
import {
  addWidget,
  displayTitle,
  overrideWidget,
  removeWidget,
  resizeWidget,
  type DashboardWidget,
  type WidgetSize,
} from "@/lib/dashboard/types";
import { withStored, type Entry } from "./widgets";
import type { WidgetWords } from "./words";

/** What a widget with no settings of its own has: a name and a colour, and nothing else. */
const NO_SETTINGS = { type: "object", properties: {} };

interface ArrangeTilesProps {
  widgets: readonly DashboardWidget[];
  entries: readonly Entry[];
  /** How titles, descriptions and settings read. For display only: the draft keeps the server's. */
  words: WidgetWords;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onChange: (widgets: readonly DashboardWidget[]) => void;
  /** Ask for the figures of a tile that is new, or whose settings are. */
  onResolve: (widget: DashboardWidget) => void;
}

/**
 * Which tiles, in what order and how large.
 *
 * Beside the grid rather than on its cards, because a card offers all four
 * sizes and the server refuses the ones a widget does not list.
 */
export function ArrangeTiles({
  widgets,
  entries,
  words,
  loading,
  failed,
  onRetry,
  onChange,
  onResolve,
}: ArrangeTilesProps) {
  const t = useTranslations("screens.dashboard");
  const [open, setOpen] = React.useState<string | null>(null);
  const entryOf = (key: string) => entries.find((entry) => entry.key === key);

  const row = (widget: DashboardWidget) => {
    const name = displayTitle(words.tile(widget));
    const sizes = entryOf(widget.key)?.sizes ?? [widget.size];
    return {
      id: widget.key,
      name,
      content: (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span dir="auto" className="text-theme-sm text-foreground min-w-32 flex-1 wrap-anywhere">
            {name}
          </span>
          <ToggleGroup
            type="single"
            variant="segmented"
            size="sm"
            value={widget.size}
            aria-label={t("size-of", { widget: name })}
            // An empty value is the size in force pressed again, which is not a choice.
            onValueChange={(size) =>
              size && onChange(resizeWidget(widgets, widget.key, size as WidgetSize))
            }
          >
            {sizes.map((size) => (
              <ToggleGroupItem key={size} value={size}>
                {t(`size.${size}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button
            variant="ghost"
            size="sm"
            disabled={!entryOf(widget.key)}
            aria-label={t("settings-of", { widget: name })}
            onClick={() => setOpen(widget.key)}
          >
            <Settings aria-hidden="true" className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t("remove", { widget: name })}
            onClick={() => onChange(removeWidget(widgets, widget.key))}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      ),
    };
  };

  const edited = widgets.find(({ key }) => key === open);
  const entry = edited && entryOf(edited.key);
  // Kept by identity: the dialog starts over whenever the schema it is given changes.
  const schema = React.useMemo(
    () => (entry?.configurable && words.entry(entry).configSchema) || NO_SETTINGS,
    [entry, words],
  );
  const shownEntries = React.useMemo(() => entries.map(words.entry), [entries, words]);

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{t("order-title")}</CardTitle>
          <CardDescription>
            {t(widgets.length === 0 ? "order-empty" : "order-body")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SortableList
            aria-label={t("order-title")}
            items={widgets.map(row)}
            onReorder={(keys) =>
              onChange(
                keys.flatMap((key) => {
                  const widget = widgets.find((one) => one.key === key);
                  return widget ? [widget] : [];
                }),
              )
            }
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("add-title")}</CardTitle>
          <CardDescription>{t("add-body")}</CardDescription>
        </CardHeader>
        <CardContent>
          <WidgetPicker
            entries={shownEntries}
            added={widgets.map(({ key }) => key)}
            loading={loading}
            error={failed}
            onRetry={onRetry}
            hasSettings={(key) => {
              const widget = widgets.find((one) => one.key === key);
              if (!widget) return false;
              const { title, color, config } = withStored(widget, entryOf(key)).override ?? {};
              return Boolean(title ?? color) || Object.keys(config ?? {}).length > 0;
            }}
            onAdd={(shown) => {
              // What the picker showed is translated; what goes in the draft is the server's.
              const added = entries.find(({ key }) => key === shown.key) ?? shown;
              const next = addWidget(widgets, added);
              onChange(next);
              const tile = next.find(({ key }) => key === added.key);
              if (tile) onResolve(tile);
            }}
            onRemove={(key) => onChange(removeWidget(widgets, key))}
          />
        </CardContent>
      </Card>
      {edited && entry && (
        <WidgetSettings
          open
          onClose={() => setOpen(null)}
          serverTitle={words.serverTitle(entry.key, entry.title)}
          override={withStored(edited, entry).override}
          schema={schema}
          optionLabel={words.option}
          config={edited.override?.config ?? edited.config ?? entry.defaultConfig}
          onSave={(patch) => {
            // The server's own name goes back under the override, so a rename
            // that is cleared shows what it is cleared to.
            const next = overrideWidget(widgets, edited.key, patch).map((widget) =>
              widget.key === edited.key ? { ...widget, title: entry.title } : widget,
            );
            onChange(next);
            setOpen(null);
            const tile = next.find(({ key }) => key === edited.key);
            if (patch.config && tile) onResolve(tile);
          }}
        />
      )}
    </div>
  );
}
