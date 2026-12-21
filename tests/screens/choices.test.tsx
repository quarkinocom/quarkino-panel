/** A list offered as options is read to its end, not to the end of its first page. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { waitFor } from "@testing-library/react";

import type { Operation } from "../../src/lib/api/operations.ts";
import { useChoices } from "../../src/lib/pages/choices.ts";
import { PageProvider } from "../../src/lib/pages/PageProvider.tsx";
import type { PageConfig } from "../../src/lib/pages/schema.ts";
import { renderScreen } from "../support/screen.tsx";

const config = { id: "test", views: {}, dialogs: {} } as unknown as PageConfig;
const listTags: Operation = {
  id: "listTags",
  method: "GET",
  path: "/tags/",
  list: { pagination: "page-size", itemsKey: "tags", sortable: [], maxPageSize: 100 },
};
const offered = [
  {
    id: "tag",
    choices: {
      operation: listTags,
      choice: ({ id }: { id: string }) => ({ value: id, label: id }),
    },
  },
];

test("every page of a list is offered", async () => {
  const held: { options?: readonly { value: string }[] } = {};
  function Take() {
    held.options = useChoices(offered as never).byId.tag;
    return null;
  }
  const rows = Array.from({ length: 130 }, (_, at) => ({ id: `tag_${at}` }));
  const { sent } = renderScreen(
    <PageProvider config={config} binding={{ views: {} } as never} t={String} params={{}}>
      <Take />
    </PageProvider>,
    {
      answer: ({ query }) => {
        const page = Number(query?.page ?? 1);
        const tags = rows.slice((page - 1) * 100, page * 100);
        return { ok: true, status: 200, body: { tags, page, pageSize: 100, total: 130 } };
      },
    },
  );
  await waitFor(() => assert.equal(held.options?.length, 130));
  assert.equal(held.options?.at(-1)?.value, "tag_129");
  assert.equal(sent.length, 2);
});
