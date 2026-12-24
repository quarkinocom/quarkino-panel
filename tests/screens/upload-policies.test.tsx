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
  assert.ok(await screen.findByText("product_gallery · 2,480 files accepted"));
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
    <UploadPoliciesScreen view="form" editing params={{ id: "upl_1" }} />,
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
    zoom: { width: 1600, height: 1600, fit: "contain", format: "avif" },
    poster: { width: 1280, fromVideoAtSec: 2 },
  });
});

test("a rendition is a row of its name and sizes, and is sent by its name", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="form" editing params={{ id: "upl_1" }} />,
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
    zoom: { width: 1600, height: 1600, fit: "contain", format: "avif" },
    poster: { width: 1280, fromVideoAtSec: 2 },
    thumb: { width: 320 },
  });
});

test("a rendition named in a way the server cannot keep is refused, and nothing is sent", async () => {
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="form" editing params={{ id: "upl_1" }} />,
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
  assert.ok((await screen.findAllByText("1,600 × 1,600, Fit inside, and AVIF")).length > 0);
  unmount();
  const { sent } = renderScreen(
    <UploadPoliciesScreen view="form" editing params={{ id: "upl_1" }} />,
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
    <UploadPoliciesScreen view="form" editing params={{ id: "upl_1" }} />,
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
