import assert from "node:assert/strict";
import test from "node:test";

/**
 * Pinning is kept by the server: what is pinned is read off the menu, and the
 * save sends back what the operator hid, so pinning never unhides anything.
 */
import * as React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";

import { useNavigationPins } from "../../src/lib/api/react/shell.ts";
import { renderScreen } from "../support/screen.tsx";

const ANSWER = {
  groups: [
    {
      key: "pinned",
      label: "Pinned",
      icon: "star",
      items: [{ key: "a.orders", label: "Orders", icon: "x", path: "/orders", creatable: false }],
    },
    {
      key: "a",
      label: "A",
      icon: "x",
      items: [{ key: "a.users", label: "Users", icon: "x", path: "/users", creatable: false }],
    },
  ],
  quickCreate: [],
  hidden: [{ key: "a.old", label: "Old", icon: "x", path: "/old", group: "a" }],
};

function Probe({ onFailure = () => {} }: { onFailure?: (error: unknown) => void }) {
  const [refetched, setRefetched] = React.useState(0);
  const refetch = React.useCallback(async () => setRefetched((n) => n + 1), []);
  // The contract's own type is wider than this sample; the hook reads only these parts.
  const pin = useNavigationPins(ANSWER as never, refetch, onFailure);
  return (
    <div>
      <p>{pin?.isPinned("a.orders") ? "orders pinned" : "orders not pinned"}</p>
      <p>{`asked again ${refetched}`}</p>
      <button type="button" onClick={() => pin?.toggle("a.users")}>
        pin users
      </button>
      <button type="button" onClick={() => pin?.toggle("a.orders")}>
        unpin orders
      </button>
    </div>
  );
}

const ok = { ok: true, status: 200, body: { groups: [], quickCreate: [], hidden: [] } };

test("pinning adds to what is pinned, keeps what was hidden, and asks for the menu again", async () => {
  const { sent } = renderScreen(<Probe />, {
    answer: ({ method }) => (method === "PUT" ? ok : null),
  });
  assert.ok(screen.getByText("orders pinned"));
  fireEvent.click(screen.getByRole("button", { name: "pin users" }));
  await waitFor(() => assert.ok(screen.getByText("asked again 1")));
  const [put] = sent.filter(({ method }) => method === "PUT");
  assert.equal(put!.path, "/admin/navigation/preferences");
  assert.deepEqual(put!.body, { pinned: ["a.orders", "a.users"], hidden: ["a.old"] });
});

test("unpinning takes the entry out, and a refusal is reported rather than swallowed", async () => {
  const failures: unknown[] = [];
  const { sent } = renderScreen(<Probe onFailure={(error) => failures.push(error)} />, {
    answer: ({ method }) =>
      method === "PUT"
        ? { ok: false, status: 500, body: { error: { code: "INTERNAL", message: "No." } } }
        : null,
  });
  fireEvent.click(screen.getByRole("button", { name: "unpin orders" }));
  await waitFor(() => assert.equal(failures.length, 1));
  const [put] = sent.filter(({ method }) => method === "PUT");
  assert.deepEqual(put!.body, { pinned: [], hidden: ["a.old"] });
  assert.ok(screen.getByText("asked again 0"));
});
