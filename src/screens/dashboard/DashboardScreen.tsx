"use client";
import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { DashboardGrid } from "@/components/ui/dashboard-grid";
import { SaveBar } from "@/components/ui/save-bar";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  getDashboard,
  getDashboardWidget,
  listDashboardWidgets,
  saveDashboardLayout,
} from "@/lib/api/generated/quarkino-operations";
import type { AppError } from "@/lib/api/app-error";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/ApiProvider";
import { useApiMutation, useDetail } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import type { Answer, Body } from "@/lib/api/shapes";
import {
  clampRange,
  DEFAULT_DASHBOARD_RANGE,
  displayTitle,
  type DashboardRange,
  type DashboardWidget,
} from "@/lib/dashboard/types";
import { useNavigationState } from "@/lib/navigation/NavigationProvider";
import { ReadFailure } from "@/lib/pages/blocks";
import { fillPath } from "@/lib/pages/schema";
import { BoardHeader } from "./BoardHeader";
import { NeedsAction } from "./NeedsAction";
import { useWidgetWords } from "./words";
import { registerDashboardKinds } from "./widget-kinds";
import { layoutBody, toWidget, withFigures, type Board, type Entry } from "./widgets";

registerDashboardKinds();

/** Behind a button, and it brings the settings' form and the sorting with it. */
const ArrangeTiles = dynamic(() => import("./ArrangeTiles").then((module) => module.ArrangeTiles), {
  ssr: false,
  loading: () => <SkeletonText lines={5} />,
});

/** Held open while the first answer is on its way, in the usual sizes. */
const PLACES: readonly DashboardWidget[] = (["M", "M", "XL", "M", "M"] as const).map(
  (size, index) => ({
    key: `place-${index}`,
    title: "",
    size,
    category: "",
    kind: "",
    error: false,
    data: null,
  }),
);

const NO_ENTRIES: readonly Entry[] = [];
const NOTHING = () => {};

/**
 * The board's one age: that of its oldest figure, because a board is only as
 * fresh as the stalest number on it.
 */
function oldestAge(widgets: readonly DashboardWidget[]): string | null {
  let oldest: string | null = null;
  for (const { cachedAt } of widgets) {
    if (cachedAt && (oldest === null || Date.parse(cachedAt) < Date.parse(oldest))) {
      oldest = cachedAt;
    }
  }
  return oldest;
}

const SAVE_FORM = "dashboard-layout";

/**
 * The dashboard: what the server resolved, in the arrangement it keeps for
 * this operator.
 *
 * Arranging is a draft over the saved one. Nothing is sent until it is saved,
 * and letting the draft go is the way back.
 */
export function DashboardScreen({ title }: { title: string }) {
  const t = useTranslations("screens.dashboard");
  const api = useApi();
  const root = useKeyRoot();
  const queryClient = useQueryClient();
  const { status: menu } = useNavigationState();
  const toast = useToast();
  const [range, setRange] = React.useState<DashboardRange>(DEFAULT_DASHBOARD_RANGE);
  const [draft, setDraft] = React.useState<readonly DashboardWidget[] | null>(null);
  const [changed, setChanged] = React.useState(false);
  /** Tiles resolved on their own since the whole was read. */
  const [resolved, setResolved] = React.useState<Readonly<Record<string, DashboardWidget>>>({});
  const [refreshing, setRefreshing] = React.useState<string | null>(null);
  const [refreshingAll, setRefreshingAll] = React.useState(false);

  const board = useDetail<Board>(
    "dashboard",
    getDashboard.path,
    `${range}`,
    { placeholderData: keepPreviousData },
    { range: `${range}` },
  );
  const catalogue = useDetail<Answer<"listDashboardWidgets">>(
    "dashboard-widgets",
    listDashboardWidgets.path,
    "all",
    // Read with the board: it says which titles are still the server's own,
    // which is what lets the panel put them in the operator's language.
    { staleTime: 5 * 60_000 },
  );
  const entries = catalogue.data?.widgets ?? NO_ENTRIES;
  const words = useWidgetWords(catalogue.data?.widgets);
  const save = useApiMutation<Answer<"saveDashboardLayout">, Body<"saveDashboardLayout">>(
    { resource: "dashboard", invalidate: "none" },
    (body) =>
      api.request({ method: saveDashboardLayout.method, path: saveDashboardLayout.path, body }),
  );
  useUnsavedWork(changed);

  const tiles = React.useMemo(
    () => (board.data?.widgets ?? []).map(toWidget),
    [board.data?.widgets],
  );
  const shown = (draft ?? tiles).map((widget) => {
    const fresh = resolved[widget.key];
    return fresh ? withFigures(widget, fresh) : widget;
  });

  const resolve = async (widget: DashboardWidget) => {
    const config = widget.override?.config ?? widget.config;
    setRefreshing(widget.key);
    try {
      const tile = await api.request<Answer<"getDashboardWidget">>({
        method: getDashboardWidget.method,
        path: fillPath(getDashboardWidget.path, { key: widget.key }),
        query: {
          range: `${range}`,
          refresh: "hard",
          ...(config && Object.keys(config).length > 0 ? { config: JSON.stringify(config) } : {}),
        },
      });
      setResolved((all) => ({ ...all, [widget.key]: toWidget(tile) }));
    } catch (error) {
      toast({
        title: t("refresh-failed", { widget: displayTitle(words.tile(widget)) }),
        description: (error as AppError).message,
        variant: "error",
      });
      // Figures that are there stay, with the age they say; a tile that has
      // none has failed, and offers to try again.
      if (!widget.data) {
        setResolved((all) => ({ ...all, [widget.key]: { ...widget, data: null, error: true } }));
      }
    } finally {
      setRefreshing((current) => (current === widget.key ? null : current));
    }
  };

  const refreshAll = async () => {
    setRefreshingAll(true);
    try {
      const fresh = await api.request<Board>({
        method: getDashboard.method,
        path: getDashboard.path,
        query: { range: `${range}`, refresh: "hard" },
      });
      queryClient.setQueryData(queryKeys.detail(root, "dashboard", `${range}`), fresh);
      setResolved({});
    } catch (error) {
      toast({
        title: t("refresh-all-failed"),
        description: (error as AppError).message,
        variant: "error",
      });
    } finally {
      setRefreshingAll(false);
    }
  };

  const leaveArranging = () => {
    setDraft(null);
    setChanged(false);
    setResolved({});
    save.reset();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    save.mutate(layoutBody(draft, entries), {
      onSuccess: async () => {
        await board.refetch();
        leaveArranging();
        toast({ title: t("saved"), variant: "success" });
      },
    });
  };

  const changeRange = (next: DashboardRange) => {
    setResolved({});
    setRange(clampRange(next));
  };

  if (!board.data && board.error) {
    return (
      <div className="flex flex-col gap-6">
        <BoardHeader title={title} range={range} onRangeChange={changeRange} age={null} />
        <ReadFailure error={board.error} onRetry={() => void board.refetch()} />
      </div>
    );
  }

  // Both or neither: what waits is above the tiles, and one arriving after the
  // other would push the rest of the page down. The key makes it a new page.
  if (!board.data || menu === "loading") {
    return (
      <div key="places" className="flex flex-col gap-6">
        {/* Every control the board will have, held still until it arrives,
            so nothing moves into the row when it does. */}
        <BoardHeader
          title={title}
          range={range}
          age={null}
          onRefresh={NOTHING}
          onArrange={NOTHING}
          waiting
        />
        <Skeleton className="h-24 w-full" />
        <DashboardGrid widgets={PLACES} loading freshness="board" />
      </div>
    );
  }

  const unavailable = board.data.unavailable ?? [];
  // Figures of the window before are never shown under the one just chosen.
  const waiting = board.isPlaceholderData;

  return (
    <div key="board" className="flex flex-col gap-6">
      <BoardHeader
        title={title}
        range={range}
        onRangeChange={draft ? undefined : changeRange}
        age={oldestAge(shown)}
        refreshing={refreshingAll}
        onRefresh={draft ? undefined : () => void refreshAll()}
        onArrange={draft ? undefined : () => setDraft(tiles)}
        waiting={waiting}
      />

      <NeedsAction />

      {unavailable.length > 0 && (
        <Alert
          variant="info"
          title={t("unavailable-title", { count: unavailable.length })}
          message={t(draft ? "unavailable-save" : "unavailable-body", {
            names: unavailable
              .map(({ key, title }) => title ?? words.serverTitle(key, key))
              .join(t("separator")),
          })}
        />
      )}

      {draft && (
        <ArrangeTiles
          widgets={draft}
          entries={entries}
          words={words}
          loading={catalogue.isPending}
          failed={catalogue.isError}
          onRetry={() => void catalogue.refetch()}
          onChange={(next) => {
            setDraft(next);
            setChanged(true);
          }}
          onResolve={(widget) => void resolve(widget)}
        />
      )}

      <DashboardGrid
        widgets={shown.map(words.tile)}
        loading={waiting && !draft}
        freshness="board"
        refreshing={refreshing}
        onRefresh={(key) => {
          const widget = shown.find((one) => one.key === key);
          if (widget) void resolve(widget);
        }}
      />

      {draft && (
        <form id={SAVE_FORM} onSubmit={submit} className="flex flex-col gap-3">
          {save.error && (
            <div role="alert">
              <Alert variant="danger" title={t("not-saved")} message={save.error.message} />
            </div>
          )}
          <SaveBar
            submitLabel={t("save")}
            cancelLabel={t("discard")}
            onCancel={leaveArranging}
            saving={save.isPending}
            dirty={changed}
            disabled={!changed || !catalogue.data}
          />
        </form>
      )}
    </div>
  );
}
