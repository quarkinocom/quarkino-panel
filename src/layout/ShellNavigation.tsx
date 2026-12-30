"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { useToast } from "@/components/ui/toast";

import { sharedOperations } from "@/config/backend";
import { localSections, navSections } from "@/config/navigation";
import { navigationIcons } from "@/config/navigation-icons";
import { useSession } from "@/lib/api/react/SessionProvider";
import { isAppError } from "@/lib/api/app-error";
import { useNavigationPins, useServerNavigation } from "@/lib/api/react/shell";
import { NavigationProvider, type NavigationStatus } from "@/lib/navigation/NavigationProvider";
import { fromServerNavigation, quickCreateFrom, type NavSection } from "@/lib/navigation/registry";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

const NONE: NavSection[] = [];

/**
 * The menu, from the server, for everything that draws one.
 *
 * No preferences are applied here. The server has applied the operator's own.
 *
 * **Nobody signed in is a panel with no backend**, and it gets the panel's own
 * tree. A workspace the operator is not in is not asked about: the page says so
 * itself, and a refused menu beside it would say it twice.
 */
export function ShellNavigation({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  const { state } = useWorkspace();
  const asks = session !== null && state.kind !== "not-a-member";

  const { navigation, answer, failed, retry, refetch } = useServerNavigation(asks);
  const t = useTranslations("nav");
  const toast = useToast();
  const onPinFailure = React.useCallback(
    (error: unknown) =>
      toast({
        variant: "error",
        title: t("pin-failed"),
        requestId: isAppError(error) ? error.requestId : undefined,
      }),
    [toast, t],
  );
  const pin = useNavigationPins(answer, refetch, onPinFailure);

  const served = React.useMemo(
    () => (navigation ? fromServerNavigation(navigation) : NONE),
    [navigation],
  );
  const quickCreate = React.useMemo(() => quickCreateFrom(navigation), [navigation]);
  // Until the server's menu is here, the sidebar draws skeleton rows and
  // nothing else: the panel's own pages alone would be a menu of one wrong entry.
  const sections = React.useMemo(
    () => (session === null ? navSections : navigation ? [...served, ...localSections] : NONE),
    [session, served, navigation],
  );

  // A tree already here outlives a refresh that failed: yesterday's menu still
  // opens doors, and the count in it is a minute old rather than gone.
  const status: NavigationStatus = !asks
    ? "ready"
    : navigation
      ? served.length > 0
        ? "ready"
        : "empty"
      : failed
        ? "error"
        : "loading";

  return (
    <NavigationProvider
      sections={sections}
      quickCreate={quickCreate}
      icons={navigationIcons}
      status={status}
      retry={retry}
      pin={session === null ? undefined : pin}
      shared={sharedOperations}
    >
      {children}
    </NavigationProvider>
  );
}
