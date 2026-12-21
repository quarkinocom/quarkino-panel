"use client";

import { useLocale } from "next-intl";
import * as React from "react";

import { NAVIGATION_REFRESH_MS, type ServerNavigation } from "@/lib/navigation/registry";
import { markReadBody, readInbox, type NotificationInbox } from "@/lib/notifications/types";

import type { operations } from "../generated/quarkino";
import {
  getNavigation,
  listMyNotifications,
  markMyNotificationsRead,
} from "../generated/quarkino-shell-operations";
import { useApi, useDetail } from "./hooks";

/** The contract's own answer, so a change to it fails here and not in the sidebar. */
type NavigationAnswer =
  operations["getNavigation"]["responses"][200]["content"]["application/json"];

export interface ServerNavigationState {
  navigation: ServerNavigation | undefined;
  failed: boolean;
  retry: () => void;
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
  return { navigation: data, failed: isError, retry };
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
