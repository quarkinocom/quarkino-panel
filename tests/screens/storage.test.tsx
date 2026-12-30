/**
 * Storage: where files go, the locations and their tests, and the migrations
 * between them, polled while they move.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import {
  cancelStorageMigration,
  clearStorageMigrationSource,
  deleteStorageLocation,
  getStorageMigration,
  getStorageStatus,
  listStorageLocations,
  setStoragePrivateLocation,
  startStorageMigration,
  testStorageLocation,
  updateStorageLocation,
} from "../../src/lib/api/generated/quarkino-operations.ts";
import type { Answer } from "../../src/lib/api/shapes.ts";
import type { RawResponse, RequestSpec } from "../../src/lib/api/transport.ts";
import { fillPath } from "../../src/lib/pages/schema.ts";
import { StorageScreen } from "../../src/screens/storage/StorageScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["storage.*"] };
const looking = { permissions: ["storage.view"] };

type Migration = Answer<"getStorageMigration">["migration"];

const openTab = async (name: string) => {
  const tab = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(tab, { button: 0 });
};
/** Opens a location's menu, and gives the item of it by its name. */
async function inMenu(location: string, item: string) {
  fireEvent.keyDown(await screen.findByRole("button", { name: `Actions for ${location}` }), {
    key: "Enter",
  });
  return screen.findByRole("menuitem", { name: item });
}
const writes = (sent: RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const refused = (status: number, key: string, message: string): RawResponse => ({
  ok: false,
  status,
  body: { error: { code: status === 403 ? "FORBIDDEN" : "CONFLICT", key, message } },
});

const moving = (overrides: Partial<Migration>): Migration => ({
  id: "smg_live",
  source: "s3",
  target: "archive",
  dryRun: false,
  activate: true,
  activated: null,
  status: "QUEUED",
  cancelRequested: false,
  rowsTotal: 1000,
  rowsMoved: 0,
  rowsSkipped: 0,
  rowsFailed: 0,
  objectsCopied: 0,
  bytesCopied: "0",
  tables: {},
  lastError: null,
  startedById: "usr_amir",
  createdAt: "2026-12-23T10:00:00.000Z",
  startedAt: null,
  finishedAt: null,
  sourceDeleteRequestedAt: null,
  sourceDeletedAt: null,
  sourceObjectsDeleted: 0,
  ...overrides,
});

/* ---- Where files go and the locations ------------------------------------ */

test("the overview draws the pointers, every location and the latest migration", async () => {
  const { sent } = renderScreen(<StorageScreen view="overview" />, as);
  const table = await screen.findByRole("table", { name: "Locations" });
  const s3 = within(table).getByRole("rowheader", { name: /s3/ });
  assert.ok(within(s3.closest("tr")!).getByText("Active"));
  const cdn = within(table).getByText("cdn").closest("tr")!;
  assert.ok(within(cdn).getByText("No answer"));
  assert.ok(within(cdn).getByText("S3 bucket · Public"));
  assert.ok(within(table).getByText("1,359"));
  // A name whose settings are gone is said so, and nothing is offered on it.
  const gone = within(table).getByText("cdn_2025").closest("tr")!;
  assert.ok(within(gone).getByText("Not configured"));
  fireEvent.click(await inMenu("cdn_2025", "Files by kind"));
  assert.ok(await screen.findByText("Files in “cdn_2025”"));
  assert.ok(screen.queryByRole("menuitem", { name: /Test|Edit|Remove/ }) === null);
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  assert.ok(screen.getByText("The settings of “cdn_2025” must come back"));
  await openTab("Moving files");
  const moves = await screen.findByRole("table", { name: "Moves, newest first" });
  const count = within(moves).getByRole("link", { name: "s3 to archive" });
  assert.match(count.getAttribute("href") ?? "", /\/system\/storage\/migrations\/smg_count(\?|$)/);
  assert.ok(within(count.closest("tr")!).getByText("Count only"));
  await openTab("Roles");
  // The active location has no control: it moves with a migration.
  assert.ok(await screen.findByText(/It changes only when a migration/));
  assert.ok(screen.queryByRole("combobox", { name: /Active location/ }) === null);
  const reads = sent.map(({ path }) => path);
  assert.ok(reads.includes(getStorageStatus.path));
  assert.ok(reads.includes(listStorageLocations.path));
  assert.deepEqual(writes(sent), []);
});

test("an operator acting for one organisation is told storage is the whole instance's", async () => {
  renderScreen(<StorageScreen view="overview" />, {
    ...as,
    answer: () =>
      refused(403, "storage.instance_only", "Storage is configured for the whole instance."),
  });
  assert.ok(await screen.findByText("Storage belongs to the whole instance"));
  assert.ok(screen.getByText(/Switch to the main workspace/));
  assert.ok(screen.queryByRole("button", { name: /try again|retry/i }) === null);
});

test("another refusal is the server's own sentence, and a failure can be tried again", async () => {
  renderScreen(<StorageScreen view="overview" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /try again|retry/i }) === null);
  renderScreen(<StorageScreen view="overview" />, {
    ...as,
    answer: () => refusal(500, "INTERNAL", "Down."),
  });
  assert.ok(await screen.findByRole("button", { name: /try again|retry/i }));
});

test("the panel's settings failing leaves the table, and editing waits for them", async () => {
  renderScreen(<StorageScreen view="overview" />, {
    ...as,
    answer: ({ path }) => (path === listStorageLocations.path ? refusal(500, "INTERNAL") : null),
  });
  await screen.findByRole("table", { name: "Locations" });
  assert.ok(await screen.findByText(/could not be read, so they cannot be edited/));
  await inMenu("archive", "Remove");
  assert.ok(screen.queryByRole("menuitem", { name: "Edit" }) === null);
});

test("someone who may only look sees no control that changes anything", async () => {
  renderScreen(<StorageScreen view="overview" />, looking);
  await screen.findByRole("table", { name: "Locations" });
  assert.ok(screen.queryByRole("button", { name: "New location" }) === null);
  await inMenu("cdn", "Files by kind");
  assert.ok(screen.queryByRole("menuitem", { name: /Test|Edit|Remove/ }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openTab("Roles");
  const mirror = (await screen.findByRole("combobox", {
    name: /Mirror location/,
  })) as HTMLSelectElement;
  assert.equal(mirror.disabled, true);
});

test("a test that fails says which step, in the store's own words", async () => {
  const { sent } = renderScreen(<StorageScreen view="overview" />, as);
  await screen.findByRole("table", { name: "Locations" });
  fireEvent.click(await inMenu("cdn", "Test"));
  assert.ok(await screen.findByText("The test of “cdn” failed"));
  const step = screen.getByText("Write a test file").closest("li")!;
  assert.ok(within(step).getByText("Failed"));
  assert.ok(within(step).getByText("AccessDenied (403): Access Denied"));
  assert.equal(screen.getAllByText("Not tried").length, 2);
  assert.ok(
    sent.some(
      ({ method, path }) =>
        method === "POST" && path === fillPath(testStorageLocation.path, { name: "cdn" }),
    ),
  );

  fireEvent.click(await inMenu("archive", "Test"));
  assert.ok(await screen.findByText("“archive” works"));
  assert.equal(screen.getAllByText("Worked").length, 3);
});

test("a location holding files keeps its endpoint and bucket, and its keys are never filled back", async () => {
  const { sent } = renderScreen(<StorageScreen view="overview" />, as);
  await screen.findByRole("table", { name: "Locations" });
  fireEvent.click(await inMenu("cdn", "Edit"));
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(dialog.getByText(/Files are stored here|its endpoint and its bucket|cannot change/));
  assert.equal((dialog.getByLabelText(/^Endpoint/) as HTMLInputElement).disabled, true);
  assert.equal((dialog.getByLabelText(/^Bucket/) as HTMLInputElement).disabled, true);
  assert.ok(dialog.getByText(/key fingerprint: e5f6a7b8/));
  assert.equal((dialog.getByLabelText(/^Access key id/) as HTMLInputElement).value, "");
  assert.equal((dialog.getByLabelText(/^Secret access key/) as HTMLInputElement).value, "");

  // Half a credential is refused before anything is sent.
  fireEvent.change(dialog.getByLabelText(/^Access key id/), { target: { value: "AKIANEW" } });
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  assert.ok(await dialog.findByText(/change together/));
  assert.deepEqual(writes(sent), []);

  fireEvent.change(dialog.getByLabelText(/^Access key id/), { target: { value: "" } });
  fireEvent.change(dialog.getByLabelText(/^Region/), { target: { value: "eu-central-1" } });
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    assert.deepEqual(
      writes(sent).map(({ method, path, body }) => [method, path, body]),
      [
        [
          "PATCH",
          fillPath(updateStorageLocation.path, { name: "cdn" }),
          { revision: 1, region: "eu-central-1" },
        ],
      ],
    ),
  );
});

test("a new location is checked before it is sent, and sent whole", async () => {
  const { sent } = renderScreen(<StorageScreen view="overview" />, as);
  await screen.findByRole("table", { name: "Locations" });
  fireEvent.click(screen.getByRole("button", { name: "New location" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText(/^Name/), { target: { value: "Backup" } });
  fireEvent.click(dialog.getByRole("button", { name: "Create" }));
  assert.ok(await dialog.findByText(/Use lower-case letters/));
  assert.deepEqual(writes(sent), []);

  const fill = (label: RegExp, value: string) =>
    fireEvent.change(dialog.getByLabelText(label), { target: { value } });
  fill(/^Name/, "backup");
  fill(/^Endpoint/, "https://s3.backup.example");
  fill(/^Bucket/, "backup");
  fill(/^Access key id/, "AKIAEXAMPLE");
  fill(/^Secret access key/, "example-secret");
  fireEvent.click(dialog.getByRole("button", { name: "Create" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "backup",
    endpoint: "https://s3.backup.example",
    bucket: "backup",
    forcePathStyle: true,
    isPublicBucket: false,
    accessKeyId: "AKIAEXAMPLE",
    secretAccessKey: "example-secret",
  });
  assert.ok(await screen.findByText("“backup” created", { exact: true }));
});

test("a location holding files cannot be removed, and one that holds none is asked about first", async () => {
  const { sent } = renderScreen(<StorageScreen view="overview" />, as);
  await screen.findByRole("table", { name: "Locations" });
  await inMenu("cdn", "Edit");
  assert.ok(screen.queryByRole("menuitem", { name: "Remove" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  assert.ok(screen.getByText(/holds files cannot be removed/));

  fireEvent.click(await inMenu("archive", "Remove"));
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(dialog.getByText("Remove “archive”?"));
  fireEvent.click(dialog.getByRole("button", { name: "Remove" }));
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ method, path }) =>
          method === deleteStorageLocation.method &&
          path === fillPath(deleteStorageLocation.path, { name: "archive" }),
      ),
    ),
  );
});

test("the private location is chosen from the private ones, the mirror never a public one", async () => {
  const { sent } = renderScreen(<StorageScreen view="overview" />, as);
  await screen.findByRole("table", { name: "Locations" });
  await openTab("Roles");
  await screen.findByRole("combobox", { name: /Mirror location/ });
  const own = (name: RegExp) => screen.getByRole("combobox", { name }) as HTMLSelectElement;
  const options = (select: HTMLSelectElement) => [...select.options].map(({ value }) => value);
  assert.deepEqual(options(own(/Private location/)), ["", "s3", "local", "archive"]);
  assert.deepEqual(options(own(/Mirror location/)), ["", "local", "archive"]);
  assert.deepEqual(options(own(/Fallback location/)), ["", "local", "archive", "cdn"]);
  assert.match(own(/Private location/).selectedOptions[0]!.textContent ?? "", /Follow the active/);

  fireEvent.change(own(/Private location/), { target: { value: "archive" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    assert.deepEqual(
      writes(sent).map(({ method, path, body }) => [method, path, body]),
      [["PUT", setStoragePrivateLocation.path, { location: "archive" }]],
    ),
  );
  assert.ok(await screen.findByText("Private location saved", { exact: true }));
});

test("a pointer the server refuses says why, under the control", async () => {
  renderScreen(<StorageScreen view="overview" />, {
    ...as,
    answer: ({ method }) =>
      method === "PUT"
        ? refused(409, "storage.mirror_public", "“cdn” is publicly readable.")
        : null,
  });
  await screen.findByRole("table", { name: "Locations" });
  await openTab("Roles");
  fireEvent.change(await screen.findByRole("combobox", { name: /Fallback location/ }), {
    target: { value: "cdn" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  assert.ok(await screen.findByText("“cdn” is publicly readable."));
});

/* ---- Migrations ---------------------------------------------------------- */

test("the migrations are listed newest first, each leading to its own page", async () => {
  renderScreen(<StorageScreen view="migrations" />, as);
  const link = await screen.findByRole("link", { name: /s3 to archive/ });
  assert.match(link.getAttribute("href") ?? "", /\/system\/storage\/migrations\/smg_count(\?|$)/);
  assert.ok(screen.getAllByText("Count only").length > 0);
  assert.ok(screen.getAllByText("Cancelled").length > 0);
});

test("a migration counts first, switches nothing while counting, and opens its page", async () => {
  const { sent, pushed } = renderScreen(<StorageScreen view="start" />, as);
  const count = (await screen.findByRole("switch", { name: /Count only/ })) as HTMLButtonElement;
  assert.equal(count.getAttribute("aria-checked"), "true");
  const activate = screen.getByRole("switch", {
    name: /Switch to the target/,
  }) as HTMLButtonElement;
  assert.equal(activate.disabled, true);

  fireEvent.click(screen.getByRole("button", { name: "Count" }));
  assert.ok(await screen.findByText(/Choose where the files go/));
  assert.deepEqual(writes(sent), []);

  fireEvent.change(screen.getByRole("combobox", { name: /^To/ }), { target: { value: "archive" } });
  fireEvent.click(screen.getByRole("button", { name: "Count" }));
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.deepEqual(
    writes(sent).map(({ method, path, body }) => [method, path, body]),
    [
      [
        "POST",
        startStorageMigration.path,
        { source: "s3", target: "archive", dryRun: true, activate: false },
      ],
    ],
  );
  assert.match(pushed[0]!, /^\/system\/storage\/migrations\/smg_4(\?|$)/);
});

test("a move that the server refuses says why, and stays on the form", async () => {
  const { pushed } = renderScreen(<StorageScreen view="start" />, {
    ...as,
    search: "source=s3&target=archive&count=0",
    answer: ({ method }) =>
      method === "POST"
        ? refused(409, "storage.migration_in_progress", "A migration is already running.")
        : null,
  });
  const count = (await screen.findByRole("switch", { name: /Count only/ })) as HTMLButtonElement;
  assert.equal(count.getAttribute("aria-checked"), "false");
  fireEvent.click(screen.getByRole("switch", { name: /Switch to the target/ }));
  fireEvent.click(screen.getByRole("button", { name: "Start moving" }));
  assert.ok(await screen.findByText("A migration is already running."));
  assert.deepEqual(pushed, []);
});

test("someone who may not start one is refused the form", async () => {
  renderScreen(<StorageScreen view="start" />, looking);
  assert.ok(await screen.findByText("Not permitted"));
});

test("a migration that moves is asked about again until it ends", async () => {
  let asked = 0;
  const path = fillPath(getStorageMigration.path, { id: "smg_live" });
  const { sent } = renderScreen(<StorageScreen view="migration" params={{ id: "smg_live" }} />, {
    ...as,
    answer: (spec) => {
      if (spec.path !== path) return null;
      asked += 1;
      const migration =
        asked === 1
          ? moving({ status: "RUNNING", rowsMoved: 400, bytesCopied: "9007199254740993" })
          : moving({
              status: "COMPLETED",
              rowsMoved: 1000,
              objectsCopied: 3000,
              activated: {
                activeFrom: "s3",
                activeTo: "archive",
                privateFrom: "s3",
                privateTo: "archive",
                policiesRepointed: 1,
              },
              finishedAt: "2026-12-23T10:02:00.000Z",
            });
      return { ok: true, status: 200, body: { migration } };
    },
  });
  assert.ok(await screen.findByRole("progressbar"));
  assert.ok(screen.getAllByText("Moving").length > 0);
  assert.ok(screen.getByText(/8 PB|8\.0 PB/));
  assert.ok(await screen.findByText("Moved", {}, { timeout: 6000 }));
  assert.ok(screen.getByText(/archive is the active location/));
  assert.ok(screen.getAllByText("From s3 to archive").length === 2);
  assert.ok(screen.getByText("1 policy now points to archive"));
  assert.ok(screen.queryByRole("progressbar") === null);
  assert.equal(sent.filter((spec) => spec.path === path).length, 2);
});

test("a moving migration can be stopped, and says it is stopping", async () => {
  const path = fillPath(getStorageMigration.path, { id: "smg_live" });
  let cancelRequested = false;
  const { sent } = renderScreen(<StorageScreen view="migration" params={{ id: "smg_live" }} />, {
    ...as,
    answer: (spec) => {
      if (spec.path === fillPath(cancelStorageMigration.path, { id: "smg_live" })) {
        cancelRequested = true;
      } else if (spec.path !== path) {
        return null;
      }
      const migration = moving({ status: "RUNNING", rowsMoved: 120, cancelRequested });
      return { ok: true, status: 200, body: { migration } };
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Stop the migration" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Stop the migration" }));
  assert.ok(await screen.findByText("Stopping"));
  assert.ok(screen.queryByRole("button", { name: "Stop the migration" }) === null);
  assert.ok(sent.some(({ method }) => method === "POST"));
});

test("a count shows what would move, per kind, and offers the move itself", async () => {
  renderScreen(<StorageScreen view="migration" params={{ id: "smg_count" }} />, as);
  const table = await screen.findByRole("table", { name: "Per kind" });
  const media = within(table).getByText("Media files").closest("tr")!;
  assert.ok(within(media).getByText("1,240"));
  assert.ok(within(media).getByText("14"));
  const move = screen.getByRole("link", { name: "Move these files" });
  assert.match(
    move.getAttribute("href") ?? "",
    /\/system\/storage\/migrations\/new\?source=s3&target=archive&count=0$/,
  );
  assert.ok(screen.queryByRole("button", { name: "Remove the source’s copies" }) === null);
});

test("the source's copies go only once its name is typed, and the page follows the removal", async () => {
  const { sent } = renderScreen(<StorageScreen view="migration" params={{ id: "smg_disk" }} />, as);
  fireEvent.click(await screen.findByRole("button", { name: "Remove the source’s copies" }));
  const dialog = await screen.findByRole("alertdialog");
  const confirm = within(dialog).getByRole("button", {
    name: "Remove the source’s copies",
  }) as HTMLButtonElement;
  assert.equal(confirm.disabled, true);
  const typed = within(dialog).getByRole("textbox");
  fireEvent.change(typed, { target: { value: "s3" } });
  assert.equal(confirm.disabled, true);
  fireEvent.change(typed, { target: { value: "local" } });
  assert.equal(confirm.disabled, false);
  fireEvent.click(confirm);
  assert.ok(await screen.findByText("The copies at “local” are removed", {}, { timeout: 6000 }));
  assert.ok(
    sent.some(
      ({ method, path }) =>
        method === "POST" &&
        path === fillPath(clearStorageMigrationSource.path, { id: "smg_disk" }),
    ),
  );
});

test("a source still in use is named in the dialog, and nothing is claimed removed", async () => {
  renderScreen(<StorageScreen view="migration" params={{ id: "smg_disk" }} />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? refused(
            409,
            "storage.source_in_use",
            "“local” still receives or serves files (fallback).",
          )
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Remove the source’s copies" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "local" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove the source’s copies" }));
  assert.ok(await within(dialog).findByText("“local” still receives or serves files (fallback)."));
  assert.ok(screen.queryByText(/are removed/) === null);
});

test("a migration nobody knows is not found", async () => {
  renderScreen(<StorageScreen view="migration" params={{ id: "smg_none" }} />, as);
  assert.ok(await screen.findByText("No storage migration with that id."));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<StorageScreen view="overview" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("table", { name: "محل‌ها" }));
});

test("a move that failed after it switched says what it switched, and can be cleared", async () => {
  renderScreen(<StorageScreen view="migration" params={{ id: "smg_switched" }} />, as);
  assert.ok(await screen.findByText("From cdn_2025 to local"));
  assert.ok(screen.getByText("Stayed archive"));
  assert.ok(screen.getByText("Switched off; it was local"));
  assert.ok(screen.getByText(/switched before it ended this way: new files go to local/));
  assert.ok(await screen.findByText("Active location now"));
  assert.ok(screen.getByRole("button", { name: "Remove the source’s copies" }));
});

test("a move that switched nothing says so", async () => {
  renderScreen(<StorageScreen view="migration" params={{ id: "smg_first" }} />, as);
  assert.ok(await screen.findByText("This move did not switch the active location."));
});

test("a move waiting too long says the worker may be down, and is cancelled in its own words", async () => {
  const path = fillPath(getStorageMigration.path, { id: "smg_live" });
  renderScreen(<StorageScreen view="migration" params={{ id: "smg_live" }} />, {
    permissions: ["storage.*", "queues.*"],
    answer: (spec) =>
      spec.path === path
        ? { ok: true, status: 200, body: { migration: moving({ status: "QUEUED" }) } }
        : spec.method === "POST"
          ? refused(409, "storage.migration_not_running", "That move has ended already.")
          : null,
  });
  assert.ok(await screen.findByText("The worker may not be running"));
  fireEvent.click(screen.getByRole("button", { name: "Cancel the move" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(dialog.getByText(/no file has moved/));
  fireEvent.click(dialog.getByRole("button", { name: "Cancel the move" }));
  assert.ok((await screen.findAllByText("That move has ended already.")).length > 0);
});

test("a location still in a role is not removed, and leads to where the role is changed", async () => {
  renderScreen(<StorageScreen view="overview" />, {
    ...as,
    answer: ({ method }) =>
      method === "DELETE"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "storage.location_in_use",
                message: "“archive” is still the mirror. Choose another location for that first.",
                details: { by: ["mirror"] },
              },
            },
          }
        : null,
  });
  fireEvent.click(await inMenu("archive", "Remove"));
  const ask = within(await screen.findByRole("alertdialog"));
  fireEvent.click(ask.getByRole("button", { name: "Remove" }));
  assert.ok(await screen.findByText(/^“archive” is still the mirror/));
  fireEvent.click(screen.getByRole("button", { name: "Change the roles" }));
  assert.ok(await screen.findByRole("combobox", { name: /Mirror location/ }));
});

test("a location that turns out to hold a mirror's copies asks for them to be given up", async () => {
  let asked = 0;
  const { sent } = renderScreen(<StorageScreen view="overview" />, {
    ...as,
    answer: ({ method }) => {
      if (method !== "DELETE") return null;
      asked += 1;
      return asked === 1
        ? refused(409, "storage.location_keeps_copies", "“archive” holds copies from before.")
        : { ok: true, status: 204, body: null };
    },
  });
  fireEvent.click(await inMenu("archive", "Remove"));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remove" }),
  );
  assert.ok(await screen.findByText("“archive” holds copies from before."));
  const again = within(screen.getByRole("alertdialog"));
  const go = again.getByRole("button", { name: "Remove" }) as HTMLButtonElement;
  assert.equal(go.disabled, true);
  fireEvent.click(again.getByRole("checkbox", { name: /stay in this location/ }));
  fireEvent.click(go);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.query, { forgetCopies: "true" });
});

test("a former mirror whose settings are gone can be forgotten", async () => {
  const { sent } = renderScreen(<StorageScreen view="overview" />, as);
  await openTab("Roles");
  fireEvent.click(await screen.findByRole("button", { name: "Forget old_mirror" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("checkbox", { name: /stay in this location/ }));
  fireEvent.click(dialog.getByRole("button", { name: "Forget" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  await waitFor(() =>
    assert.equal(screen.queryByRole("button", { name: "Forget old_mirror" }), null),
  );
});

test("a location that receives private files cannot be made public, said under the switch", async () => {
  renderScreen(<StorageScreen view="overview" />, {
    ...as,
    answer: ({ method }) =>
      method === "PATCH"
        ? refused(
            409,
            "storage.location_receives_private_files",
            "“archive” receives private files, so it cannot be public.",
          )
        : null,
  });
  await screen.findByRole("table", { name: "Locations" });
  fireEvent.click(await inMenu("archive", "Edit"));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(dialog.getByRole("switch", { name: /^Public/ }));
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  assert.ok(await dialog.findByText(/receives private files, so it cannot be public/));
  assert.equal(dialog.queryByText(/could not be saved|not saved/i), null);
});
