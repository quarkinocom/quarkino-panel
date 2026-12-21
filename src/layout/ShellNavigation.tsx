"use client";

import * as React from "react";

import { localSections, navSections } from "@/config/navigation";
import { navigationIcons } from "@/config/navigation-icons";
import { useSession } from "@/lib/api/react/SessionProvider";
import { useServerNavigation } from "@/lib/api/react/shell";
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

  const { navigation, failed, retry } = useServerNavigation(asks);

  const served = React.useMemo(
    () => (navigation ? fromServerNavigation(navigation) : NONE),
    [navigation],
  );
  const quickCreate = React.useMemo(() => quickCreateFrom(navigation), [navigation]);
  const sections = React.useMemo(
    () => (session === null ? navSections : [...served, ...localSections]),
    [session, served],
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
    >
      {children}
    </NavigationProvider>
  );
}
