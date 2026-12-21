"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { readRememberedWorkspace, rememberWorkspace, subscribeRememberedWorkspace } from "./memory";
import {
  WORKSPACE_PARAM,
  currentOf,
  resolveWorkspace,
  type Workspace,
  type WorkspaceState,
} from "./resolve";

export interface WorkspaceContextValue {
  workspaces: readonly Workspace[];
  state: WorkspaceState;
  /** Move to another workspace: the same page, in it, with nothing else carried. */
  select: (id: string) => void;
  /** Have the server read the list and the session again, keeping the page. */
  reload?: () => void;
}

const NONE: WorkspaceContextValue = { workspaces: [], state: { kind: "none" }, select: () => {} };

const NO_WORKSPACES: readonly Workspace[] = [];

const WorkspaceContext = React.createContext<WorkspaceContextValue>(NONE);

/**
 * The workspace the operator is inside, for everything below.
 *
 * It fetches nothing. The list is the fork's, loaded on the server by
 * `src/config/workspaces.ts` and handed down by the root layout, and it is
 * empty in the base — so the base is in no workspace, every cache key says so,
 * and the switcher draws nothing.
 *
 * **The address carries the workspace**, as `?workspace=`, so a link names the
 * workspace it was sent from. A page reached without one — the sidebar's links
 * do not know about workspaces — gets it written back in place, so the history
 * holds one entry and the URL is always a link somebody can send.
 */
export function WorkspaceProvider({
  workspaces,
  remembered,
  children,
}: {
  /** `null` when the server could not read the list, which is not an empty one. */
  workspaces: readonly Workspace[] | null;
  /** The cookie as the server read it, so the first paint agrees with the server's. */
  remembered: string | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get(WORKSPACE_PARAM);

  const memory = React.useSyncExternalStore(
    subscribeRememberedWorkspace,
    readRememberedWorkspace,
    () => remembered,
  );

  const state = React.useMemo(
    () => resolveWorkspace(workspaces, requested, memory),
    [workspaces, requested, memory],
  );
  const currentId = currentOf(state)?.id ?? null;

  React.useEffect(() => {
    if (currentId === null) return;
    // A workspace reached by a link is the one to come back to.
    rememberWorkspace(currentId);
    if (requested === currentId) return;
    const next = new URLSearchParams(params.toString());
    next.set(WORKSPACE_PARAM, currentId);
    // The browser's own `replaceState`, not `router.replace`: the page is
    // already the right one, so there is nothing to ask the server for. A router
    // navigation while the page hydrates also left every tag in the head twice.
    // After this commit's effects, because the router starts listening for a
    // native change in an effect of its own, which runs after this one.
    let current = true;
    queueMicrotask(() => {
      if (current) window.history.replaceState(null, "", `${pathname}?${next.toString()}`);
    });
    return () => {
      current = false;
    };
  }, [currentId, requested, pathname, params]);

  const select = React.useCallback(
    (id: string) => {
      rememberWorkspace(id);
      // Only the workspace is carried. A page of one workspace's filters, or a
      // saved view that exists only there, means nothing in another.
      router.push(`${pathname}?${new URLSearchParams({ [WORKSPACE_PARAM]: id }).toString()}`);
    },
    [pathname, router],
  );

  const value = React.useMemo(
    () => ({
      workspaces: workspaces ?? NO_WORKSPACES,
      state,
      select,
      reload: () => router.refresh(),
    }),
    [workspaces, state, select, router],
  );
  return <WorkspaceStateProvider value={value}>{children}</WorkspaceStateProvider>;
}

/**
 * The context without the router: what `WorkspaceProvider` renders, and what a
 * test or a catalogue cell mounts to put something inside a workspace without
 * an App Router around it.
 */
export function WorkspaceStateProvider({
  value,
  children,
}: {
  value: WorkspaceContextValue;
  children: React.ReactNode;
}) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

/** Where the operator is. Outside a provider — a catalogue cell, a test — in none. */
export const useWorkspace = (): WorkspaceContextValue => React.useContext(WorkspaceContext);
