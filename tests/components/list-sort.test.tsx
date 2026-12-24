import assert from "node:assert/strict";
import test from "node:test";

/** The list's order, named in words and changed from one menu. */
import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { ListSort } from "../../src/components/ui/list-sort.tsx";
import type { ListQuery } from "../../src/lib/api/list-query.ts";

const FIELDS = [
  { field: "title", label: "Title" },
  { field: "updatedAt", label: "Last change" },
];

test("it names the order in force, and a choice asks the list for another", async () => {
  const asked: ListQuery[] = [];
  renderPanel(
    <ListSort
      fields={FIELDS}
      query={{ page: 3, pageSize: 25, sort: [{ field: "updatedAt", dir: "desc" }] }}
      onQueryChange={(query) => asked.push(query)}
    />,
  );
  const button = screen.getByRole("button", { name: "Sort by: Last change, descending" });
  fireEvent.keyDown(button, { key: "Enter" });
  const now = await screen.findByRole("menuitemradio", { name: "Last change, descending" });
  assert.equal(now.getAttribute("aria-checked"), "true");
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Title, ascending" }));
  assert.deepEqual(asked[0]?.sort, [{ field: "title", dir: "asc" }]);
  assert.equal(asked[0]?.page, 1);
});

test("the default order takes the sort away", async () => {
  const asked: ListQuery[] = [];
  renderPanel(
    <ListSort
      fields={FIELDS}
      query={{ page: 1, pageSize: 25, sort: [{ field: "title", dir: "asc" }] }}
      onQueryChange={(query) => asked.push(query)}
    />,
  );
  fireEvent.keyDown(screen.getByRole("button", { name: /^Sort by/ }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Default order" }));
  assert.ok(!asked[0]?.sort?.length);
});

test("a list that cannot be ordered offers nothing", () => {
  const view = renderPanel(
    <ListSort fields={[]} query={{ page: 1, pageSize: 25 }} onQueryChange={() => {}} />,
  );
  assert.equal(view.container.querySelector("button"), null);
});
