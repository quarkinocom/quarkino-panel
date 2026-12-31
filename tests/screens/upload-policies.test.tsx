/**
 * Sizes that are typed in megabytes and sent in bytes, and a trial that answers
 * in the dialog it was asked in.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { listUploadPolicies } from "../../src/lib/api/generated/quarkino-operations.ts";
import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { UploadPoliciesScreen } from "../../src/screens/upload-policies/UploadPoliciesScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const all = { permissions: ["media.*"] };
const MEGABYTE = 1024 * 1024;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

test("a system policy cannot be deleted from the list, and another can", async () => {
  renderScreen(<UploadPoliciesScreen view="list" />, all);
  const [system] = await screen.findAllByRole("button", { name: "Actions for Product gallery" });
  fireEvent.keyDown(system!, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Try a file" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Delete" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await waitFor(() => assert.ok(screen.queryByRole("menu") === null));
  const [own] = screen.getAllByRole("button", { name: "Actions for Launch film" });
  fireEvent.keyDown(own!, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Delete" }));
});

test("a policy says what it accepts, and how its renditions are made", async () => {
  renderScreen(<UploadPoliciesScreen view="detail" params={{ id: "upl_1" }} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Product gallery" }));
  assert.ok(await screen.findByText("Image, Video"));
  assert.ok(screen.getByText(/Image: up to 5 MB/));
  assert.ok((await screen.findAllByText("640 × 640")).length > 0);
  assert.ok(screen.getAllByText(/from second 2 of the video/).length > 0);
});

test("a seeded policy is named by its key in the operator's language, and a renamed one keeps its name", async () => {
  const seeded = (key: string, name: string, displayTitle: string) => ({
    id: key,
    key,
    name,
    displayTitle,
    isSystem: true,
    maxBytes: 1024,
    maxFiles: 1,
  });
  const policies = [
    seeded("default", "Default", "پیش‌فرض"),
    seeded("ugc_attachment", "Public-post attachment", "پیوست دیدگاه"),
    // Renamed by an operator: the panel's word no longer fits it.
    seeded("payment_receipt", "Bank slips", "Bank slips"),
    seeded("press_kit", "Press kit", "Press kit"),
  ];
  renderScreen(<UploadPoliciesScreen view="list" />, {
    ...all,
    answer: ({ method, path }) =>
      method === "GET" && path === listUploadPolicies.path
        ? { ok: true, status: 200, body: { policies, total: 4, page: 1, pageSize: 25 } }
        : null,
  });
  assert.ok((await screen.findAllByText("Default")).length > 0);
  assert.ok(screen.getAllByText("Public-post attachment").length > 0);
  assert.ok(screen.getAllByText("Bank slips").length > 0);
  assert.ok(screen.getAllByText("Press kit").length > 0);
  assert.equal(screen.queryByText("پیش‌فرض"), null);
});

test("a policy's page says how many files it took, where the server counted them", async () => {
  renderScreen(<UploadPoliciesScreen view="detail" params={{ id: "upl_1" }} />, all);
  assert.ok(await screen.findByText("Assets accepted, in every organisation"));
  assert.ok(screen.getByText("2,480"));
});

test("a policy with no rules accepts anything", async () => {
  const bare = { id: "upl_9", key: "open", name: "Open", maxBytes: 1024, maxFiles: 1 };
  renderScreen(<UploadPoliciesScreen view="detail" params={{ id: "upl_9" }} />, {
    ...all,
    answer: () => ({ ok: true, status: 200, body: { policy: bare } }),
  });
  assert.equal((await screen.findAllByText("Anything")).length, 3);
  assert.ok(screen.getAllByText("No renditions are defined").length > 0);
});

test("a new policy is typed in megabytes and sent in bytes", async () => {
  const { sent, pushed } = renderScreen(<UploadPoliciesScreen view="form" />, all);
  type(await screen.findByLabelText(/^Name/), "Press kit");
  type(screen.getByLabelText(/^Key/), "press_kit");
  const size = screen.getByRole("group", { name: /^Size/ });
  type(within(size).getByLabelText("To"), "20");
  const extensions = screen.getByLabelText(/^Extensions/);
  fireEvent.change(extensions, { target: { value: ".pdf" } });
  fireEvent.keyDown(extensions, { key: "Enter" });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.key, "press_kit");
  assert.equal(body.maxBytes, 20 * MEGABYTE);
  assert.deepEqual([body.minFiles, body.maxFiles], [1, 1]);
  assert.deepEqual(body.allowedExtensions, ["pdf"]);
  assert.deepEqual(body.renditionSet, {});
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.match(pushed[0]!, /^\/system\/upload-policies\/upl_/);
});

test("an edit opens on megabytes, keeps the key and sends the rest back as it was", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_1" }} />,
    all,
  );
  type(await screen.findByDisplayValue("Product gallery"), "Gallery");
  assert.ok(screen.getByDisplayValue("product_gallery").hasAttribute("readonly"));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.ok(!Object.hasOwn(body, "key"));
  assert.equal(body.name, "Gallery");
  assert.equal(body.maxBytes, 200 * MEGABYTE);
  assert.deepEqual(body.kindMaxBytes, { IMAGE: 5 * MEGABYTE, VIDEO: 200 * MEGABYTE });
  assert.deepEqual(body.renditionSet, {
    card: { width: 640, height: 640 },
    // What was chosen is kept as it is, and what was not is not added.
    zoom: { width: 1600, height: 1600, fit: "contain", format: "avif", quality: 60 },
    poster: { width: 1280, fromVideoAtSec: 2 },
  });
});

test("a rendition is a row of its name and sizes, and is sent by its name", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_1" }} />,
    all,
  );
  await screen.findByDisplayValue("Product gallery");
  assert.ok(screen.getByDisplayValue("card"));
  fireEvent.click(screen.getByRole("button", { name: "Add a rendition" }));
  type(screen.getByRole("textbox", { name: "Rendition, row 4" }), "thumb");
  type(screen.getByRole("textbox", { name: "Width (px), row 4" }), "320");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body.renditionSet, {
    card: { width: 640, height: 640 },
    // What was chosen is kept as it is, and what was not is not added.
    zoom: { width: 1600, height: 1600, fit: "contain", format: "avif", quality: 60 },
    poster: { width: 1280, fromVideoAtSec: 2 },
    thumb: { width: 320 },
  });
});

test("a rendition named in a way the server cannot keep is refused, and nothing is sent", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_1" }} />,
    all,
  );
  await screen.findByDisplayValue("Product gallery");
  fireEvent.click(screen.getByRole("button", { name: "Add a rendition" }));
  type(screen.getByRole("textbox", { name: "Rendition, row 4" }), "Big thumb");
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(
    (
      await screen.findAllByText(
        "A row is incomplete or holds a value that is not allowed. Check the rows.",
      )
    ).length > 0,
  );
  assert.equal(writes(sent).length, 0);
});

test("a rendition's fit and format are chosen, and say so beside its size", async () => {
  const { unmount } = renderScreen(
    <UploadPoliciesScreen view="detail" params={{ id: "upl_1" }} />,
    all,
  );
  assert.ok((await screen.findAllByText("1,600 × 1,600")).length > 0);
  assert.ok(screen.getAllByText("Fit inside").length > 0);
  assert.ok(screen.getAllByText("AVIF").length > 0);
  unmount();
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_1" }} />,
    all,
  );
  await screen.findByDisplayValue("Product gallery");
  const fit = screen.getByRole("combobox", { name: "Fit, row 1" }) as HTMLSelectElement;
  assert.equal(fit.value, "");
  fireEvent.change(fit, { target: { value: "contain" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Format, row 1" }), {
    target: { value: "png" },
  });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, Record<string, unknown>>;
  assert.deepEqual(body.renditionSet!.card, {
    width: 640,
    height: 640,
    fit: "contain",
    format: "png",
  });
});

test("a frame taken from a video is given no format, and nothing is sent", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_1" }} />,
    all,
  );
  await screen.findByDisplayValue("Product gallery");
  fireEvent.change(screen.getByRole("combobox", { name: "Format, row 3" }), {
    target: { value: "jpeg" },
  });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(
    (
      await screen.findAllByText(
        "A row is incomplete or holds a value that is not allowed. Check the rows.",
      )
    ).length > 0,
  );
  assert.equal(writes(sent).length, 0);
});

test("a trial answers in its own dialog, with what it could not check", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="detail" params={{ id: "upl_3" }} />,
    all,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Try a file" }));
  const dialog = within(await screen.findByRole("dialog"));
  type(dialog.getByLabelText(/^File name/), "film.mov");
  type(dialog.getByLabelText(/^Declared type/), "video/quicktime");
  type(dialog.getByLabelText(/^Size/), "900");
  fireEvent.click(dialog.getByRole("button", { name: "Try" }));
  assert.ok(await dialog.findByText("“film.mov” would not be accepted"));
  assert.ok(dialog.getByText("Files that end in .mov are not accepted."));
  assert.ok(dialog.getByText("Whether the content is what the name says."));
  assert.deepEqual(writes(sent)[0]!.body, {
    originalName: "film.mov",
    declaredMime: "video/quicktime",
    sizeBytes: 900,
  });
});

test("rebuilding says how many files it goes over, and is queued", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="detail" params={{ id: "upl_1" }} />,
    all,
  );
  await screen.findByRole("heading", { level: 1, name: "Product gallery" });
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  assert.ok(screen.queryByRole("menuitem", { name: "Delete" }) === null);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Rebuild renditions" }));
  assert.ok(await screen.findByText(/2,480 files were accepted/));
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.match(writes(sent)[0]!.path, /upl_1\/regenerate$/);
});

const read = (regeneration: unknown) => ({
  permissions: ["media.*"],
  answer: ({ method, path }: RequestSpec) =>
    method === "GET" && path === "/admin/upload-policies/upl_1"
      ? {
          ok: true as const,
          status: 200,
          body: {
            policy: {
              id: "upl_1",
              key: "avatar",
              name: "Avatar",
              displayTitle: "Avatar",
              maxBytes: 1024,
              assetCount: 831,
              renditionSet: { card: { width: 640, height: 640 } },
              ...(regeneration !== undefined && { regeneration }),
            },
          },
        }
      : null,
});
const page = <UploadPoliciesScreen view="detail" params={{ id: "upl_1" }} />;
const ended = {
  status: "done",
  requestedAt: "2026-12-19T09:08:00.000Z",
  startedAt: "2026-12-19T09:10:00.000Z",
  finishedAt: "2026-12-19T09:14:00.000Z",
  counts: { processed: 810, skipped: 18, failed: 3 },
};

test("the last rebuild says how it ended and what it built, and can be asked for again", async () => {
  renderScreen(page, read(ended));
  assert.ok(await screen.findByText("Last rebuild of renditions"));
  assert.ok(screen.getByText("Done"));
  assert.ok(screen.getByText("810 files"));
  fireEvent.click(screen.getByRole("button", { name: "Rebuild again" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.doesNotMatch(dialog.textContent ?? "", /running now/);
});

test("while one runs, another is said to follow it", async () => {
  renderScreen(page, read({ ...ended, status: "running", finishedAt: null, counts: null }));
  assert.ok(await screen.findByText("Running"));
  assert.ok(screen.getByText("Not finished yet"));
  assert.equal(screen.queryByRole("button", { name: "Rebuild again" }), null);
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Rebuild renditions" }));
  assert.ok(await screen.findByText(/A rebuild is running now, and yours runs after it ends/));
});

test("a rebuild nobody remembers, or that the server does not tell of, is left out", async () => {
  for (const none of [null, undefined]) {
    const { unmount } = renderScreen(page, read(none));
    await screen.findByRole("heading", { level: 1, name: "Avatar" });
    assert.equal(screen.queryByText("Last rebuild of renditions"), null);
    unmount();
  }
});

test("the storage location is one of the configured ones, and none is the default", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_2" }} />,
    {
      permissions: ["media.*", "storage.*"],
    },
  );
  const store = await screen.findByLabelText(/^Storage location/);
  assert.equal((store as HTMLSelectElement).selectedOptions[0]!.textContent, "Default");
  await waitFor(() => assert.ok(within(store).getAllByRole("option").length > 2));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { storageTarget: unknown }).storageTarget, null);
});

test("a location this role may not list is kept as it is", async () => {
  const kept = {
    id: "upl_9",
    key: "films",
    name: "Films",
    displayTitle: "Films",
    maxBytes: 1024,
    storageTarget: "archive",
  };
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_9" }} />,
    {
      permissions: ["media.*"],
      answer: ({ method }) =>
        method === "GET" ? { ok: true, status: 200, body: { policy: kept } } : null,
    },
  );
  const store = (await screen.findByLabelText(/^Storage location/)) as HTMLSelectElement;
  assert.equal(store.value, "archive");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { storageTarget: unknown }).storageTarget, "archive");
});

test("an operator of one organisation, who is told no count, has no column for it", async () => {
  const told = { id: "upl_9", key: "open", name: "Open", displayTitle: "Open", maxBytes: 1024 };
  renderScreen(<UploadPoliciesScreen view="list" />, {
    ...all,
    answer: ({ method, path }) =>
      method === "GET" && path === listUploadPolicies.path
        ? { ok: true, status: 200, body: { policies: [told], total: 1, page: 1, pageSize: 20 } }
        : null,
  });
  assert.ok(await screen.findByRole("columnheader", { name: /^Max size/ }));
  assert.equal(screen.queryByRole("columnheader", { name: /^Assets/ }), null);
});

test("the policies can be narrowed by when they were made", async () => {
  const { sent } = renderScreen(<UploadPoliciesScreen view="list" />, {
    permissions: ["media.*"],
    search: "?from=2026-06-01&to=2026-06-30",
  });
  assert.ok((await screen.findAllByText(/Created/)).length > 0);
  await waitFor(() => assert.ok(sent.some(({ query }) => query?.createdFrom && query.createdTo)));
});

test("a size's quality is kept, chosen, and gone where its format has none", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_1" }} />,
    all,
  );
  await screen.findByDisplayValue("Product gallery");
  const quality = (row: number) =>
    screen.queryByRole("textbox", { name: `Quality, row ${row}` }) as HTMLInputElement | null;
  type(quality(1)!, "70");
  assert.equal(quality(2)!.value, "60");
  // A frame of a video has none.
  assert.equal(quality(3), null);
  fireEvent.change(screen.getByRole("combobox", { name: "Format, row 2" }), {
    target: { value: "png" },
  });
  assert.equal(quality(2), null);
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  // Every size goes, for the server puts this set in place of the one it has.
  assert.deepEqual((writes(sent)[0]!.body as Record<string, unknown>).renditionSet, {
    card: { width: 640, height: 640, quality: 70 },
    zoom: { width: 1600, height: 1600, fit: "contain", format: "png" },
    poster: { width: 1280, fromVideoAtSec: 2 },
  });
});

test("what a size holds that the form does not draw goes back with it", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="edit" editing params={{ id: "upl_1" }} />,
    {
      ...all,
      answer: ({ method, path }) =>
        method === "GET" && path.endsWith("/upl_1")
          ? {
              ok: true,
              status: 200,
              body: {
                policy: {
                  id: "upl_1",
                  key: "product_gallery",
                  name: "Product gallery",
                  allowedKinds: ["IMAGE"],
                  allowedExtensions: [],
                  allowedMimeTypes: [],
                  maxBytes: MEGABYTE,
                  minFiles: 0,
                  maxFiles: 1,
                  renditionSet: { webp: {}, card: { width: 600, sharpen: 2 } },
                },
              },
            }
          : null,
    },
  );
  await screen.findByDisplayValue("Product gallery");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as Record<string, unknown>).renditionSet, {
    webp: {},
    card: { width: 600, sharpen: 2 },
  });
});
