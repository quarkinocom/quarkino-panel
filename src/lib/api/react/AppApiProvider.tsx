"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";

import { PasswordChangeGate } from "@/components/session/PasswordChangeGate";
import { useNotRecorded } from "@/components/session/useNotRecorded";
import { SessionEndedDialog } from "@/components/session/SessionEndedDialog";
import { StepUpProvider } from "@/components/common/StepUpProvider";
import { getAuthConfig } from "@/lib/api/generated/quarkino-shell-operations";
import { ApiProvider } from "@/lib/api/react/ApiProvider";
import { useDetail } from "@/lib/api/react/hooks";
import { createSessionRefresh, endSession } from "@/lib/api/react/session-refresh";
import { ACCESS_QUERY_KEY, SessionProvider, useSession } from "@/lib/api/react/SessionProvider";
import {
  restoreAccess,
  restoreSession,
  type Access,
  type Session,
} from "@/lib/api/session/capabilities";
import type { Answer } from "@/lib/api/shapes";
import { panelRouteAdapter } from "@/lib/api/session/route-adapter";
import { ApiClient, DATA_ROUTE, fetchStream, fetchTransport } from "@/lib/api/transport";
import { transportFor } from "@/lib/api/fixtures";
import { adapter, experimentalOperations, extendFixtures, stepUp } from "@/config/backend";
import { actingWorkspace } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

/**
 * The composition root: the client, built once, from `src/config/backend`.
 *
 * Two spikes each wrote this file for themselves, differently, and each
 * spent time on the same three discoveries. It is the base's job:
 *
 * - **The client.** `useApi()` throws "a fork chooses one", which is the right
 *   error and was the wrong amount of guidance: nothing said where the choice
 *   lives. It lives in `src/config/backend.ts` now, and this reads it.
 * - **The fixture seam.** `transportFor()` returned one transport with no way
 *   for a fork to add its own paths, so spikes wrapped it by hand. The
 *   wrapper is `extendFixtures` and the composing happens here.
 * The field registry is **not** filled here any more. It was, so that a form
 * worked wherever it was mounted, and that put every field control — the date
 * and time pickers, the media and reference pickers, the combobox — in the
 * first load of every route, forms or none. A form's host registers what it
 * draws: the page engine's `PageForm` and every screen that mounts a
 * `SchemaForm` of its own call `registerPageFields()`, and a type nobody
 * registered renders as `UnsupportedField`, which says so on screen.
 */
export function AppApiProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("common");
  const queryClient = useQueryClient();
  // The same reading the cache keys take (`useKeyRoot`): what is asked in one
  // workspace is stored under it. A switch builds a new client.
  const workspace = actingWorkspace(useWorkspace().state);

  // `NEXT_PUBLIC_` because this is a client component and the value is
  // inlined at build time. One spike lost ten minutes to building without it and
  // getting a panel stuck on skeletons **with a clean console** — no error,
  // no failed request, just a transport pointed at nothing. Reading both
  // names means a fork that sets only the server-side one still works.
  const fixtures = process.env.NEXT_PUBLIC_API_FIXTURES === "1" || process.env.API_FIXTURES === "1";

  /** The session ended while a form held unsaved input, and the page stayed. */
  const [held, setHeld] = React.useState(false);

  // One refresh per 401, however many requests noticed it, and a second 401
  // ends the session — `security-review`'s rule, which the client had the
  // machinery for and was never handed until the session proxy. None under fixtures: they
  // never expire a session, so there is nothing to refresh.
  const refresh = React.useMemo(
    () =>
      fixtures ? undefined : createSessionRefresh(queryClient, { onHold: () => setHeld(true) }),
    [fixtures, queryClient],
  );

  const notRecorded = useNotRecorded();
  const { ask: askAgain } = notRecorded;

  const client = React.useMemo(() => {
    if (fixtures) {
      // With the scenario and the latency the environment asks for.
      const base = transportFor(adapter);
      return new ApiClient({
        baseUrl: DATA_ROUTE,
        adapter,
        // A fork's own paths sit in front of the base's, and only under
        // fixtures: wrapping the real network would be a fork mocking
        // production, which is the thing `API_FIXTURES` exists to keep separate.
        transport: extendFixtures ? extendFixtures(base) : base,
        fallbackMessage: t("backend-unavailable"),
        askAgain,
      });
    }

    // The real backend, always through the panel's own origin. The
    // browser holds no token, so it cannot talk to the backend directly: the
    // data route attaches the credential on the server. There is deliberately
    // no setting for pointing the browser at the backend itself — that was the
    // configuration this replaced, and it could only ever work where panel and
    // backend happened to share an origin.
    return new ApiClient({
      baseUrl: DATA_ROUTE,
      adapter,
      transport: fetchTransport,
      stream: fetchStream,
      fallbackMessage: t("backend-unavailable"),
      offlineMessage: t("offline"),
      refresh,
      workspace,
      askAgain,
      // A grant can end while the page is open. Ask again what is allowed, so
      // the next door that is locked is not drawn.
      onForbidden: () => void queryClient.invalidateQueries({ queryKey: ACCESS_QUERY_KEY }),
    });
  }, [fixtures, t, refresh, workspace, queryClient, askAgain]);

  /**
   * The panel's own `/api/auth`, for a signed-in operator. Through an
   * `ApiClient` rather than a bare `fetch` for one reason: it shares `refresh`,
   * so a 401 here is the same single refresh a data request would get, not a
   * second one racing it for a rotated token. The real transport even under
   * fixtures, because `/api/auth` is the panel's own route either way.
   */
  const auth = React.useMemo(
    () =>
      new ApiClient({
        baseUrl: "/api/auth",
        adapter: panelRouteAdapter(adapter),
        transport: fetchTransport,
        fallbackMessage: t("backend-unavailable"),
        offlineMessage: t("offline"),
        refresh,
        workspace,
      }),
    [t, refresh, workspace],
  );

  /**
   * Who is signed in, asked only when the server rendered with a credential
   * and no session.
   */
  const loadSession = React.useMemo(() => {
    return async (): Promise<Session | null> => {
      const body = await auth.request<{ session?: unknown }>({ method: "GET", path: "/me" });
      // The route already built it; rebuilt here anyway, on the rule that the
      // browser does not take a payload's shape on trust.
      return restoreSession(body?.session);
    };
  }, [auth]);

  /** What they may do in this workspace, asked again on every switch. */
  const loadAccess = React.useCallback(async (): Promise<Access | null> => {
    const body = await auth.request<{ access?: unknown }>({ method: "GET", path: "/access" });
    return restoreAccess(body?.access);
  }, [auth]);

  return (
    <ApiProvider client={client}>
      <SessionProvider
        load={loadSession}
        loadAccess={loadAccess}
        experimental={experimentalOperations}
      >
        <FirstPassword auth={auth}>
          <SessionStepUp auth={auth}>{children}</SessionStepUp>
        </FirstPassword>
      </SessionProvider>
      {notRecorded.dialog}
      {refresh && (
        <SessionEndedDialog
          open={held}
          onResume={() => {
            // A session exists again, made in another tab. The coordinator
            // may refresh once more, and every answer on screen is asked for
            // again under it — the form's own input is component state, not
            // cache, so it is untouched by this.
            refresh.reset();
            void queryClient.invalidateQueries();
            setHeld(false);
          }}
          onLeave={() => void endSession(queryClient)}
        />
      )}
    </ApiProvider>
  );
}

/** The panel, or the form that replaces a password somebody else chose. */
function FirstPassword({ auth, children }: { auth: ApiClient; children: React.ReactNode }) {
  const { session } = useSession();
  const { data } = useDetail<Answer<"getAuthConfig">>("sign-in", getAuthConfig.path, "config", {
    enabled: session?.passwordChangeRequired === true,
  });
  return (
    <PasswordChangeGate
      minLength={data?.passwordPolicy.minLength}
      onChangePassword={async (change) => {
        await auth.request({ method: "POST", path: "/password", body: change });
      }}
    >
      {children}
    </PasswordChangeGate>
  );
}

/** Step-up where the backend has it, asking for the factor this operator has. */
function SessionStepUp({ auth, children }: { auth: ApiClient; children: React.ReactNode }) {
  const { session } = useSession();
  const adapter = React.useMemo(() => stepUp?.({ session, auth }) ?? null, [session, auth]);
  return <StepUpProvider adapter={adapter}>{children}</StepUpProvider>;
}
