/**
 * One screen, on a backend the test holds.
 *
 * What `AppApiProvider` mounts, with the transport and the permissions handed
 * in, and an address that moves when the screen asks it to.
 */
import { afterEach } from "node:test";

import { cleanup } from "@testing-library/react";
import * as React from "react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { experimentalOperations } from "../../src/config/backend.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import { createScreenFixtures } from "../../src/lib/api/fixtures/screens.ts";
import { ApiProvider } from "../../src/lib/api/react/ApiProvider.tsx";
import { SessionProvider } from "../../src/lib/api/react/SessionProvider.tsx";
import { SessionSeedProvider } from "../../src/lib/api/react/session-seed.tsx";
import { StepUpGateProvider } from "../../src/lib/api/react/step-up.ts";
import type { Session } from "../../src/lib/api/session/capabilities.ts";
import {
  ApiClient,
  type RawResponse,
  type RequestSpec,
  type Transport,
} from "../../src/lib/api/transport.ts";
import { renderPanel, type PanelRenderOptions } from "./render.tsx";

/**
 * `renderPanel` takes a tree down when the next one goes up, so a file's last
 * one stays. A page with a relative time on it holds the shared clock, whose
 * interval keeps the process from ever ending.
 */
afterEach(cleanup);

const OPERATOR: Session = {
  id: "u1",
  email: "op@example.test",
  displayName: "Op",
  capabilities: [],
  twoFactor: false,
  hasPasskey: false,
  passwordChangeRequired: false,
  backend: "quarkino",
};

export interface ScreenOptions extends PanelRenderOptions {
  /** What the operator may do. */
  permissions?: readonly string[];
  /** The coarse ones, for the operations that ask for those. */
  capabilities?: readonly string[];
  /** The id of the workspace they act in, as records carry it. */
  workspaceId?: string;
  /** Whether that is the instance's own organisation. */
  atRoot?: boolean;
  /** What the address carries after its `?`. */
  search?: string;
  /** Answers before the fixtures do. `null` leaves it to them. */
  answer?: (spec: RequestSpec) => RawResponse | null;
}

export const refusal = (status: number, code: string, message = "Refused."): RawResponse => ({
  ok: false,
  status,
  body: { error: { code, message } },
});

/**
 * A backend whose first write asks for a fresh factor, and an operator who gives it:
 * `ask` is what the dialog would do, which this stands in for.
 */
export function steppingUp(ui: React.ReactNode, ask: () => void = () => {}) {
  let proven = false;
  const gate = {
    adapter: {
      factor: "password" as const,
      required: (error: unknown) => (error as { code?: string }).code === "STEP_UP_REQUIRED",
      exchange: async () => ({ granted: true as const }),
    },
    ask: async () => {
      ask();
      proven = true;
      return true;
    },
  };
  return {
    ui: <StepUpGateProvider value={gate}>{ui}</StepUpGateProvider>,
    answer: ({ method }: RequestSpec) =>
      method === "GET" || proven ? null : refusal(403, "STEP_UP_REQUIRED", "Prove it again."),
  };
}

export function renderScreen(ui: React.ReactNode, options: ScreenOptions = {}) {
  const {
    permissions = ["currencies.*"],
    capabilities = [],
    workspaceId,
    atRoot,
    search = "",
    answer,
    ...panel
  } = options;
  const fixtures = createScreenFixtures();
  const sent: RequestSpec[] = [];
  const pushed: string[] = [];

  const transport: Transport = async (spec) => {
    sent.push(spec);
    const body = answer?.(spec) ?? fixtures(spec, panel.locale ?? "en");
    if (!body) throw new Error(`Nothing answers ${spec.method} ${spec.path}`);
    return body;
  };
  const client = new ApiClient({
    baseUrl: "",
    adapter: quarkinoAdapter,
    transport,
    fallbackMessage: "It did not work.",
  });

  function Address({ children }: { children: React.ReactNode }) {
    const [query, setQuery] = React.useState(search);
    const router = React.useMemo<AppRouterInstance>(() => {
      const noop = () => {};
      return {
        refresh: noop,
        push: (href) => void pushed.push(href),
        replace: (href) => setQuery(new URL(href, "http://localhost").search),
        back: noop,
        forward: noop,
        prefetch: noop,
        bfcacheId: "test",
      };
    }, []);
    const params = React.useMemo(() => new URLSearchParams(query), [query]);
    return (
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value="/here">
          <SearchParamsContext.Provider value={params}>{children}</SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>
    );
  }

  const access = { workspace: null, workspaceId, atRoot, capabilities, permissions };
  const view = renderPanel(
    <Address>
      <SessionSeedProvider seed={{ session: OPERATOR, hasCredential: true, access }}>
        <SessionProvider experimental={experimentalOperations}>
          <ApiProvider client={client}>{ui}</ApiProvider>
        </SessionProvider>
      </SessionSeedProvider>
    </Address>,
    panel,
  );
  return { ...view, sent, pushed };
}
