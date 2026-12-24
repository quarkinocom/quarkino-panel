/**
 * What a content type's fields ask the server for. A rich text's own picture
 * goes through the editor upload, whose address carries the file's id: the
 * server finds a file in use by that id inside the text, so a picture put in
 * any other way would read as unused and could be deleted from under the page.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { waitFor } from "@testing-library/react";

import type { FieldServices } from "../../src/components/fields/services.tsx";
import { PageProvider } from "../../src/lib/pages/PageProvider.tsx";
import type { PageConfig } from "../../src/lib/pages/schema.ts";
import { useContentServices } from "../../src/screens/entries/useContentServices.ts";
import { renderScreen } from "../support/screen.tsx";

const config = { id: "test", views: {}, dialogs: {} } as unknown as PageConfig;

function render(permissions: readonly string[]) {
  const held: { services?: FieldServices } = {};
  function Take() {
    held.services = useContentServices();
    return null;
  }
  const view = renderScreen(
    <PageProvider config={config} binding={{ views: {} } as never} t={String} params={{}}>
      <Take />
    </PageProvider>,
    {
      permissions,
      answer: ({ method, path }) =>
        method === "POST" && /\/admin\/media\/editor$/.test(path)
          ? {
              ok: true,
              status: 200,
              body: {
                assetId: "med_77",
                kind: "IMAGE",
                url: "https://shop.example.test/media/med_77/webp",
              },
            }
          : null,
    },
  );
  return { ...view, held };
}

test("a rich text's picture goes up through the editor upload, at an address that names it", async () => {
  const { held, sent } = render(["media.*", "content.*.*", "content_types.*"]);
  await waitFor(() => assert.ok(held.services?.embed));
  const src = await held.services!.embed!(new File(["x"], "dock.png", { type: "image/png" }));
  assert.equal(src, "https://shop.example.test/media/med_77/webp");
  assert.ok(src.includes("med_77"));
  const posted = sent.filter(({ method }) => method === "POST");
  assert.deepEqual(
    posted.map(({ path }) => /\/admin\/media\/editor$/.test(path)),
    [true],
  );
  assert.ok(posted[0]!.body instanceof FormData);
});

test("somebody who may not upload is offered no upload of either kind", async () => {
  const { held } = render(["media.list", "content.*.*", "content_types.*"]);
  await waitFor(() => assert.ok(held.services));
  assert.ok(held.services!.embed === undefined);
  assert.ok(held.services!.upload === undefined);
});
