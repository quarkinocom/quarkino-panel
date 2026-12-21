/**
 * The next person on a shared browser inherits nothing from the last.
 *
 * Signing out cleared the query cache and nothing else, so saved views (with
 * their search text), palette history, layouts, table arrangements and tour
 * state all stayed for whoever sat down next. Each store below is driven
 * through its own API rather than by writing its key by hand, so this proves
 * the registry names the keys the stores actually write.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";

import { renderPanel } from "../support/render.tsx";
import { readSourceFiles, repoRoot } from "../support/files.ts";
import {
  DEVICE_KEYS,
  OPERATOR_KEYS,
  OPERATOR_PREFIXES,
  forgetOperator,
} from "../../src/lib/browser-storage.ts";
import { localSavedViewStore } from "../../src/lib/views/local-store.ts";
import { localPaletteUsageStore } from "../../src/lib/palette/local-store.ts";
import { localDashboardLayoutStore } from "../../src/lib/dashboard/local-store.ts";
import { localTourDismissalStore } from "../../src/lib/help/local-store.ts";
import { useKept } from "../../src/lib/pages/kept.ts";
import { saveLayout } from "../../src/lib/windows/persistence.ts";
import { localColumnPreferenceStore } from "../../src/hooks/useTablePreferences.tsx";
import { writeUnsent } from "../../src/lib/unsent/local-store.ts";
import { THEME_STORAGE_KEY } from "../../src/context/theme-init.ts";
import { SessionProvider, useSession } from "../../src/lib/api/react/SessionProvider.tsx";
import { createSessionRefresh } from "../../src/lib/api/react/session-refresh.ts";
import { holdUnsavedWork } from "../../src/lib/api/react/unsaved-work.ts";
import { ApiClient, DATA_ROUTE, fetchTransport } from "../../src/lib/api/transport.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";

/** A fork's own key, which the base must leave where it found it. */
const FORKS_OWN = "fork-device-setting";

/** A page that keeps the id of what it started. */
function StartsSomething() {
  const [, keep] = useKept("run");
  React.useEffect(() => keep("run_1"), [keep]);
  return null;
}

/** An operator at work: every store the base keeps in this browser, written. */
async function anOperatorWorked() {
  window.localStorage.clear();
  await localSavedViewStore.create({
    resource: "users",
    name: "Accounts named Karimi",
    state: { search: "Karimi" },
    scope: "PRIVATE",
    isDefault: false,
  });
  localPaletteUsageStore.record("nav:users");
  await localDashboardLayoutStore.save([{ widgetKey: "sales", size: "M" }]);
  localTourDismissalStore.dismiss("welcome", 1);
  saveLayout([
    {
      id: "log",
      title: "Log",
      inlineStart: 10,
      top: 10,
      width: 400,
      height: 300,
      minimised: false,
      maximised: false,
      offset: 0,
    },
  ]);
  localColumnPreferenceStore.save("users", { hidden: ["email"] });
  const { unmount } = renderPanel(<StartsSomething />);
  unmount();
  writeUnsent("work-1", [{ id: "a" }]);
  window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
  window.localStorage.setItem(FORKS_OWN, "compact");
}

function keys(): string[] {
  return Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)!)
    .filter(Boolean)
    .sort();
}

const operatorData = (key: string) =>
  OPERATOR_KEYS.includes(key) || OPERATOR_PREFIXES.some((prefix) => key.startsWith(prefix));

/** The network the panel's own origin answers on, refusing every data request. */
function refusingNetwork() {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: URL | RequestInfo) => {
    const url = new URL(String(input), "http://localhost");
    if (url.pathname === "/api/auth/logout") return Response.json({ ok: true });
    return Response.json(
      {
        error: {
          code: "UNAUTHORIZED",
          key: "auth.missing_or_invalid_access_token",
          message: "",
          status: 401,
        },
      },
      {
        status: 401,
      },
    );
  }) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

test("the premise: every store the base keeps wrote a key, and each is classified", async () => {
  await anOperatorWorked();
  const written = keys().filter((key) => key !== FORKS_OWN);
  // Eight stores, eight keys — a store that wrote nothing would make every
  // assertion below vacuous.
  assert.equal(written.length, 8, `wrote ${written.join(", ")}`);
  for (const key of written) {
    assert.ok(operatorData(key) || DEVICE_KEYS.includes(key), `${key} is in neither list`);
  }
});

test("forgetting the operator takes their data and leaves the device's", async () => {
  await anOperatorWorked();
  forgetOperator();
  assert.deepEqual(keys(), [FORKS_OWN, THEME_STORAGE_KEY].sort());
});

test("storage that throws is nothing to forget, and never fails a sign-out", () => {
  const blocked = {
    get length(): number {
      throw new DOMException("blocked", "SecurityError");
    },
  } as unknown as Storage;
  assert.doesNotThrow(() => forgetOperator(blocked));
});

test("signing out forgets the operator", async () => {
  await anOperatorWorked();
  const restore = refusingNetwork();
  // Sign-out ends in a full navigation, which jsdom reports as "Not
  // implemented: navigation" and does not perform — and which it will not let
  // a test replace. The line in the output is that, not a failure.
  function SignOut() {
    const { signOut } = useSession();
    return (
      <button type="button" onClick={() => void signOut()}>
        out
      </button>
    );
  }
  const view = renderPanel(
    <SessionProvider>
      <SignOut />
    </SessionProvider>,
  );
  try {
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "out" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    assert.deepEqual(keys().filter(operatorData), []);
    assert.ok(keys().includes(THEME_STORAGE_KEY), "the theme is the device's, and stays");
  } finally {
    view.unmount();
    restore();
  }
});

for (const held of [false, true]) {
  test(`a session that ends by expiry forgets the operator${held ? ", even when the page is kept" : ""}`, async () => {
    await anOperatorWorked();
    const restore = refusingNetwork();
    const release = held ? holdUnsavedWork() : () => {};
    const queryClient = new QueryClient();
    try {
      const client = new ApiClient({
        baseUrl: DATA_ROUTE,
        adapter: quarkinoAdapter,
        transport: fetchTransport,
        fallbackMessage: "fallback",
        refresh: createSessionRefresh(queryClient, {
          navigate: () => {},
          onHold: () => {},
        }),
      });
      await assert.rejects(client.request({ method: "GET", path: "/admin/users" }));
      await new Promise((resolve) => setTimeout(resolve, 30));
      assert.deepEqual(keys().filter(operatorData), []);
      assert.ok(keys().includes(THEME_STORAGE_KEY));
    } finally {
      queryClient.clear();
      release();
      restore();
    }
  });
}

/**
 * The files that write to browser storage. A new one is a store the registry
 * has not classified, and the test above cannot drive what it does not know
 * about — so the scan fails until the writer is added to both.
 */
const WRITERS = [
  "src/context/ThemeProvider.tsx",
  "src/hooks/useTablePreferences.tsx",
  "src/lib/dashboard/local-store.ts",
  "src/lib/help/local-store.ts",
  "src/lib/pages/kept.ts",
  "src/lib/palette/local-store.ts",
  "src/lib/unsent/local-store.ts",
  "src/lib/views/local-store.ts",
  "src/lib/windows/persistence.ts",
];

test("every file that writes to browser storage is one the registry knows", () => {
  const found = readSourceFiles(["src"])
    .filter(({ source }) => /(?:local|session)Storage\.setItem\(/.test(source))
    .map(({ path }) => path);
  assert.deepEqual(
    found,
    WRITERS,
    "A file started or stopped writing to browser storage. Classify its key in\n" +
      "src/lib/browser-storage.ts — operator data or a device preference — then\n" +
      "drive it in anOperatorWorked() and list it here.",
  );
  // And the registry is the one place that decides: it imports every store.
  const registry = readFileSync(resolve(repoRoot, "src/lib/browser-storage.ts"), "utf8");
  for (const store of [
    "dashboard/local-store",
    "help/local-store",
    "pages/kept",
    "palette/local-store",
    "unsent/local-store",
    "views/local-store",
    "windows/persistence",
    "useTablePreferences",
    "theme-init",
  ]) {
    assert.ok(registry.includes(store), `browser-storage.ts does not import ${store}`);
  }
});
