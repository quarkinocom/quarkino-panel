"use client";

import { useLocale } from "next-intl";
import * as React from "react";

import type { NavPin } from "@/lib/navigation/NavigationProvider";
import { NAVIGATION_REFRESH_MS, type ServerNavigation } from "@/lib/navigation/registry";
import { markReadBody, readInbox, type NotificationInbox } from "@/lib/notifications/types";

import type { operations } from "../generated/quarkino";
import {
  getNavigation,
  listMyNotifications,
  markMyNotificationsRead,
  saveNavigationPreferences,
} from "../generated/quarkino-shell-operations";
import { useApi, useDetail } from "./hooks";

/** The contract's own answer, so a change to it fails here and not in the sidebar. */
type NavigationAnswer =
  operations["getNavigation"]["responses"][200]["content"]["application/json"];

export interface ServerNavigationState {
  navigation: ServerNavigation | undefined;
  /** The answer as the contract types it, for what reads more than the tree. */
  answer: NavigationAnswer | undefined;
  failed: boolean;
  retry: () => void;
  refetch: () => Promise<unknown>;
}

/**
 * The operator's menu.
 *
 * Kept by workspace and by language: what they may reach belongs to the
 * workspace, and the words arrive in their language already. Asked again every
 * minute, which is also what keeps every count in it fresh.
 */
export function useServerNavigation(enabled: boolean): ServerNavigationState {
  const { data, isError, refetch } = useDetail<NavigationAnswer>(
    "navigation",
    getNavigation.path,
    useLocale(),
    { enabled, refetchInterval: NAVIGATION_REFRESH_MS },
  );
  const retry = React.useCallback(() => void refetch(), [refetch]);
  return { navigation: data, answer: data, failed: isError, retry, refetch };
}

/** The key the server gives the group it hoists pinned entries into. */
const PINNED_GROUP = "pinned";

type PreferencesBody = NonNullable<
  operations["saveNavigationPreferences"]["requestBody"]
>["content"]["application/json"];

/**
 * Pinning, kept by the server for this operator.
 *
 * What is pinned is read off the menu itself: the server hoists those entries
 * into a group of their own. The save replaces the whole preference, so what
 * the operator hid is sent back as it was. The menu is asked again afterwards,
 * because it is the server that places a pinned entry.
 *
 * The answer does not say the order an operator stored, and nothing in the
 * panel sets one, so none is sent.
 */
export function useNavigationPins(
  navigation: NavigationAnswer | undefined,
  refetch: () => Promise<unknown>,
  onFailure: (error: unknown) => void,
): NavPin | undefined {
  const api = useApi();
  const [busy, setBusy] = React.useState(false);
  const pinned = React.useMemo(
    () =>
      navigation?.groups.find((group) => group.key === PINNED_GROUP)?.items.map(({ key }) => key) ??
      [],
    [navigation],
  );
  const hidden = React.useMemo(
    () => (navigation?.hidden ?? []).map(({ key }) => key),
    [navigation],
  );
  return React.useMemo(() => {
    if (!navigation) return undefined;
    return {
      busy,
      isPinned: (key: string) => pinned.includes(key),
      toggle: (key: string) => {
        const next = pinned.includes(key) ? pinned.filter((one) => one !== key) : [...pinned, key];
        const body: PreferencesBody = { pinned: next, hidden };
        setBusy(true);
        void api
          .request<unknown>({
            method: saveNavigationPreferences.method,
            path: saveNavigationPreferences.path,
            body,
          })
          .then(() => refetch())
          .catch(onFailure)
          .finally(() => setBusy(false));
      },
    };
  }, [navigation, busy, pinned, hidden, api, refetch, onFailure]);
}

/** The signed-in operator's own inbox: how it is read, and how it is marked read. */
export function useInbox() {
  const api = useApi();
  return React.useMemo(
    () => ({
      list: async (signal?: AbortSignal): Promise<NotificationInbox> =>
        readInbox(
          await api.request<unknown>({
            method: listMyNotifications.method,
            path: listMyNotifications.path,
            signal,
          }),
        ),
      markRead: async (ids?: readonly string[]): Promise<void> => {
        await api.request<unknown>({
          method: markMyNotificationsRead.method,
          path: markMyNotificationsRead.path,
          body: markReadBody(ids),
        });
      },
    }),
    [api],
  );
}
