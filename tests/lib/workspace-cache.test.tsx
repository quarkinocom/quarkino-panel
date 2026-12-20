import assert from "node:assert/strict";
import test from "node:test";

/**
 * Switching workspace changes the list rather than refetching into the same
 * rows.
 *
 * The base has no screen that reads through the cache, so this is where the
 * claim is held. A list is read with `useList` inside one workspace, the
 * workspace changes, and what is on screen must never be the first workspace's
 * rows under the second's name — the silent failure a cache key without the
 * workspace produces. The client answers by the path it was asked, and the path
 * names the workspace.
 */
import * as React from "react";
import { act } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";

import { renderPanel } from "../support/render.tsx";
import { ApiProvider } from "../../src/lib/api/react/ApiProvider.tsx";
import { useList } from "../../src/lib/api/react/hooks.ts";
import type { ListEndpoint } from "../../src/lib/api/list-query.ts";
import type { ApiClient } from "../../src/lib/api/transport.ts";
import { resolveWorkspace, type Workspace } from "../../src/lib/workspace/resolve.ts";
import {
  WorkspaceStateProvider,
  useWorkspace,
} from "../../src/lib/workspace/WorkspaceProvider.tsx";

const WORKSPACES: Workspace[] = [
  { id: "north", name: "North" },
  { id: "south", name: "South" },
];
const ENDPOINT: ListEndpoint = { pagination: "page-size" };

/** A server that answers slowly enough for a stale page to be visible if one is served. */
function client() {
  const asked: string[] = [];
  const release: (() => void)[] = [];
  const api = {
    adapterName: "fixture",
    list: (path: string) => {
      asked.push(path);
      const workspace = path.split("/")[2]!;
      return new Promise((resolve) =>
        release.push(() =>
          resolve({
            items: [{ id: `${workspace}-1`, name: `${workspace} record` }],
            total: 1,
            page: 1,
            pageSize: 10,
            hasMore: false,
          }),
        ),
      );
    },
  } as unknown as ApiClient;
  return { api, asked, answer: () => release.splice(0).forEach((go) => go()) };
}

function Records() {
  const workspace = useWorkspace();
  const id = workspace.state.kind === "many" ? workspace.state.current.id : "none";
  const list = useList<{ id: string; name: string }>("records", `/w/${id}/records`, ENDPOINT, {
    page: 1,
    pageSize: 10,
  });
  return <p>{list.isPending ? "loading" : list.data?.items.map((row) => row.name).join(",")}</p>;
}

function inside(id: string) {
  return {
    workspaces: WORKSPACES,
    state: resolveWorkspace(WORKSPACES, id, null),
    select: () => {},
  };
}

/** TanStack schedules its fetches and its notifications a macrotask away. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });

test("a switch shows the new workspace's rows, never the old ones under its name", async () => {
  const { api, asked, answer } = client();
  const tree = (id: string) => (
    <ApiProvider client={api}>
      <WorkspaceStateProvider value={inside(id)}>
        <Records />
      </WorkspaceStateProvider>
    </ApiProvider>
  );
  // The panel's own garbage-collection time rather than the test helper's
  // zero: switching back is where keying earns its keep over clearing.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 300_000, staleTime: 60_000 } },
  });
  const { container, rerender, unmount } = renderPanel(tree("north"), { queryClient });
  try {
    await settle();
    answer();
    await settle();
    assert.equal(container.textContent, "north record");

    rerender(tree("south"));
    await settle();
    // Before the answer: loading, not North's rows wearing South's name.
    assert.equal(container.textContent, "loading");
    answer();
    await settle();
    assert.equal(container.textContent, "south record");
    assert.deepEqual(asked, ["/w/north/records", "/w/south/records"]);

    // And back: North's page is still cached under North's key, so it is instant.
    rerender(tree("north"));
    await settle();
    assert.equal(container.textContent, "north record");
    assert.equal(queryClient.getQueryCache().getAll().length, 2);
  } finally {
    // Its five-minute garbage-collection timers would hold the process open.
    unmount();
    queryClient.clear();
  }
});
