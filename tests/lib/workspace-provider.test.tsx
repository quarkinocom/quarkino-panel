import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of an earlier issue that lives in the browser: the remembered choice, and the
 * provider that writes the workspace into the address. `e2e/workspace.spec.ts`
 * drives the same thing through a real page; this holds it where Node's
 * coverage can see it, with the App Router's three contexts faked.
 */
import * as React from "react";
import { act } from "@testing-library/react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { renderPanel } from "../support/render.tsx";
import {
  readRememberedWorkspace,
  rememberWorkspace,
  subscribeRememberedWorkspace,
} from "../../src/lib/workspace/memory.ts";
import { WorkspaceProvider, useWorkspace } from "../../src/lib/workspace/WorkspaceProvider.tsx";

const WORKSPACES = [
  { id: "north", name: "North" },
  { id: "south", name: "South" },
];

function forget() {
  document.cookie = "workspace=; Path=/; Max-Age=0";
}

/* ---- The remembered choice ---------------------------------------------- */

test("the remembered workspace round-trips through the cookie, encoded, and tells its readers once", () => {
  forget();
  assert.equal(readRememberedWorkspace(), null);
  let told = 0;
  const stop = subscribeRememberedWorkspace(() => (told += 1));
  try {
    rememberWorkspace("team one/ünï");
    assert.equal(readRememberedWorkspace(), "team one/ünï");
    assert.match(document.cookie, /workspace=team%20one%2F%C3%BCn%C3%AF/);
    rememberWorkspace("team one/ünï");
    assert.equal(told, 1, "remembering the same one again tells nobody");
  } finally {
    stop();
    forget();
  }
  rememberWorkspace("north");
  assert.equal(told, 1, "an unsubscribed reader is not told");
  forget();
});

/* ---- The provider -------------------------------------------------------- */

function mount(path: string, query: string) {
  const replaced: string[] = [];
  const pushed: string[] = [];
  const noop = () => {};
  const router: AppRouterInstance = {
    refresh: noop,
    push: (href) => void pushed.push(href),
    replace: () => assert.fail("a page that is already right was asked for again"),
    back: noop,
    forward: noop,
    prefetch: noop,
    bfcacheId: "test",
  };
  window.history.replaceState = (_data, _unused, url) => void replaced.push(String(url));
  let context: ReturnType<typeof useWorkspace> | null = null;
  function Reader() {
    context = useWorkspace();
    return null;
  }
  const view = renderPanel(
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={path}>
        <SearchParamsContext.Provider value={new URLSearchParams(query)}>
          <WorkspaceProvider workspaces={WORKSPACES} remembered={null}>
            <Reader />
          </WorkspaceProvider>
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  );
  return { view, replaced, pushed, context: () => context! };
}

test("a page reached without a workspace gets one written into its address, in place", async () => {
  forget();
  const { replaced, context } = mount("/profile", "tab=security");
  await act(async () => {});
  assert.deepEqual(replaced, ["/profile?tab=security&workspace=north"]);
  assert.equal(context().state.kind, "many");
  assert.equal(readRememberedWorkspace(), "north", "the one reached is the one to come back to");
  forget();
});

test("a workspace already in the address is kept, and remembered", async () => {
  forget();
  const { replaced } = mount("/profile", "workspace=south");
  await act(async () => {});
  assert.deepEqual(replaced, []);
  assert.equal(readRememberedWorkspace(), "south");
  forget();
});

test("switching carries the workspace and nothing else, and is remembered", () => {
  forget();
  const { pushed, context } = mount("/users", "workspace=north&page=2&search=a");
  act(() => context().select("south"));
  assert.deepEqual(pushed, ["/users?workspace=south"]);
  assert.equal(readRememberedWorkspace(), "south");
  forget();
});

test("a workspace the operator is not in is said so, and not quietly swapped", async () => {
  forget();
  const { replaced, context } = mount("/profile", "workspace=somebody-elses");
  await act(async () => {});
  assert.equal(context().state.kind, "not-a-member");
  assert.deepEqual(replaced, [], "the address keeps what was asked");
  assert.equal(readRememberedWorkspace(), null);
});

test("outside a provider there is no workspace, and switching is a no-op", () => {
  let context: ReturnType<typeof useWorkspace> | null = null;
  function Reader() {
    context = useWorkspace();
    return null;
  }
  renderPanel(<Reader />);
  assert.equal(context!.state.kind, "none");
  assert.deepEqual(context!.workspaces, []);
  context!.select("north");
});
