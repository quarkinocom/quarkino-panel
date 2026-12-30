/**
 * Imports: what each import needs, its template, and the one page that checks
 * a job before it is applied. The upload itself is not here: the transport
 * carries JSON only.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ImportsScreen } from "../../src/screens/imports/ImportsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["catalog.*"] };
const list = <ImportsScreen view="list" />;
const upload = (key: string) => <ImportsScreen view="upload" params={{ key }} />;
const job = (id: string) => <ImportsScreen view="preview" params={{ key: "catalog.prices", id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

test("the list names each import and how a row of it is matched", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Prices/ });
  assert.ok(within(row).getByText("catalog.prices"));
  assert.ok(within(row).getByText("sku, context"));
  const link = within(row).getAllByRole("link")[0]!;
  assert.equal(link.getAttribute("href"), "/data/imports/catalog.prices");
});

test("the list's header uploads a file: it asks which import, then opens that import's page", async () => {
  const { pushed } = renderScreen(list, as);
  // There before the list has come, as the design draws it.
  fireEvent.click(screen.getByRole("button", { name: "Upload a file" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("option", { name: "Prices" });
  const go = within(dialog).getByRole("button", { name: "Continue" }) as HTMLButtonElement;
  assert.equal(go.disabled, true);
  fireEvent.change(within(dialog).getByLabelText(/^Import/), {
    target: { value: "catalog.prices" },
  });
  fireEvent.click(go);
  await waitFor(() => assert.deepEqual(pushed, ["/data/imports/catalog.prices"]));
});

test("the upload page says which import it is under its name", async () => {
  renderScreen(upload("catalog.prices"), as);
  assert.ok(await screen.findByText("Prices · catalog.prices"));
  assert.ok(screen.getByRole("heading", { level: 1, name: "Upload a file" }));
});

const choose = (name: string) => {
  const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
  fireEvent.change(input, { target: { files: [new File(["a,b\n1,2\n"], name)] } });
};

test("the upload page lists the columns and holds the button until a file is chosen", async () => {
  renderScreen(upload("catalog.prices"), as);
  assert.ok(await screen.findByText("sku"));
  assert.ok(screen.getByRole("button", { name: "Download the template" }));
  const send = screen.getByRole("button", { name: "Upload and check" });
  assert.equal((send as HTMLButtonElement).disabled, true);
});

test("a file goes up as a form and the page goes on to the job", async () => {
  const { sent, pushed } = renderScreen(upload("catalog.prices"), as);
  await screen.findByText("sku");
  choose("prices.csv");
  fireEvent.click(screen.getByRole("button", { name: "Upload and check" }));
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.equal(pushed[0], "/data/imports/catalog.prices/jobs/tj_import");
  const asked = writes(sent)[0]!;
  assert.equal(call(asked), "POST /admin/imports/catalog.prices");
  assert.ok(asked.body instanceof FormData);
  assert.equal((asked.body.get("file") as File).name, "prices.csv");
});

test("the values an import asks for are required, and go before the file", async () => {
  const { sent } = renderScreen(upload("content.entries"), as);
  const field = await screen.findByLabelText(/Content type/);
  choose("entries.csv");
  const send = screen.getByRole("button", { name: "Upload and check" });
  assert.equal((send as HTMLButtonElement).disabled, true);
  fireEvent.change(field, { target: { value: "post" } });
  fireEvent.click(send);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const form = writes(sent)[0]!.body as FormData;
  assert.deepEqual([...form.keys()], ["params", "file"]);
  assert.equal(form.get("params"), JSON.stringify({ typeKey: "post" }));
});

test("a refused file is refused in the server's words and nothing moves on", async () => {
  const { pushed } = renderScreen(upload("catalog.prices"), as);
  await screen.findByText("sku");
  choose("prices.pdf");
  fireEvent.click(screen.getByRole("button", { name: "Upload and check" }));
  assert.ok(
    await screen.findByText("That file is not a CSV, an XLSX spreadsheet or a JSONL file."),
  );
  assert.equal(pushed.length, 0);
});

test("an import that is not there says so", async () => {
  renderScreen(upload("nowhere"), as);
  assert.ok(await screen.findByText("Not found"));
});

test("the template is downloaded in the format asked for", async (t) => {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  const { sent } = renderScreen(upload("catalog.prices"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Download the template" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("radio", { name: "XLSX" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Download" }));
  await waitFor(() => assert.deepEqual(saved, ["prices-template.csv"]));
  const asked = sent.find(({ path }) => path.endsWith("/template"))!;
  assert.equal(asked.path, "/admin/imports/catalog.prices/template");
  assert.equal(asked.query?.format, "xlsx");
});

test("a previewed job waits to be checked, and writes nothing", async () => {
  const { sent } = renderScreen(job("tj_import"), as);
  assert.ok(await screen.findByText("Not checked yet"));
  assert.equal(writes(sent).length, 0);
  assert.ok(screen.queryByRole("button", { name: "Apply" }) === null);
});

test("the check shows the counts and the rows with errors, then offers the apply", async () => {
  const { sent } = renderScreen(job("tj_import"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Check the file" }));
  assert.ok(await screen.findByText("2 rows have errors"));
  // A key the backend can answer has words; one it cannot is said as it came.
  assert.ok(screen.getByText(/“abc” is not a number/));
  assert.ok(screen.getByText("transfer.import.future.unheard_of"));
  assert.ok(screen.getByText("note"));
  assert.equal(call(writes(sent)[0]!), "POST /admin/imports/jobs/tj_import/preview");
  assert.ok(screen.getByRole("button", { name: "Apply" }));
});

test("applying asks for the word first, then sends the token and the mode", async () => {
  const { sent } = renderScreen(job("tj_import"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Check the file" }));
  fireEvent.click(await screen.findByRole("radio", { name: /Best effort/ }));
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("12 new records"));
  assert.equal(writes(sent).length, 1);
  const confirm = within(dialog).getByRole("button", { name: "Apply" });
  assert.equal((confirm as HTMLButtonElement).disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "Apply" } });
  fireEvent.click(confirm);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const applied = writes(sent)[1]!;
  assert.equal(call(applied), "POST /admin/imports/jobs/tj_import/apply");
  assert.deepEqual(applied.body, {
    previewToken: "preview-token-0123456789abcdef",
    mode: "best_effort",
  });
});

test("an applied job shows what it wrote and offers its refused rows", async () => {
  renderScreen(job("tj_applied"), as);
  assert.ok(await screen.findByText("3 rows were not written"));
  assert.ok(await screen.findByText("rd_1"));
  assert.ok(screen.getByRole("button", { name: "Download refused rows" }));
});

test("a job that is not there says so", async () => {
  renderScreen(job("tj_nowhere"), as);
  assert.ok(await screen.findByText("There is no such export job."));
});

test("a problem is worded in Persian too", async () => {
  renderScreen(job("tj_import"), { ...as, locale: "fa" });
  fireEvent.click(await screen.findByRole("button", { name: "بررسی فایل" }));
  assert.ok(await screen.findByText(/«abc» عدد/));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("row", { name: /قیمت‌ها/ }));
});

test("in Persian an importer is named in the server's Persian", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("row", { name: /قیمت‌ها/ }));
  assert.equal(screen.queryByText("Prices"), null);
  assert.ok(screen.getByRole("row", { name: /ریدایرکت‌ها/ }));
});

/** Longer than the two seconds between two reads of a job. */
const soon = { timeout: 6000 };

test("a big file is checked in the background, and the page follows it to its preview", async () => {
  const { sent } = renderScreen(job("tj_places_cancelled"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Check again" }));
  assert.ok(await screen.findByText("You may leave this page"));
  assert.ok(screen.getByRole("progressbar", { name: /Rows checked/ }));
  assert.equal(writes(sent)[0]!.query?.background, "true");
  assert.ok(await screen.findByText("2 rows have errors", {}, soon));
  // What a skipped row was left alone for.
  assert.ok(screen.getByText(/address was kept/));
});

test("an apply that wrote nothing is told apart from one that stopped halfway", async () => {
  renderScreen(job("tj_places_cancelled"), as);
  assert.ok(await screen.findByText("The import was stopped. Nothing was written."));
  assert.ok(screen.getByRole("button", { name: "Check again" }));
  renderScreen(job("tj_places_stalled"), as);
  assert.ok(await screen.findByText(/Part of it may have been written/));
  assert.ok(screen.getByRole("link", { name: "Upload the file again" }));
});

test("a stopped best-effort run says what stays and what was not tried", async () => {
  renderScreen(job("tj_places_stopped"), as);
  assert.ok(await screen.findByText("6,240 rows were written and stay"));
  assert.ok(screen.getByText("Not tried"));
  assert.ok(screen.getByText("12,000"));
  assert.ok(screen.getByText(/the panel’s value is kept\. \(160\)/));
});

test("a lost right sends one to who can give it, not to another try alone", async () => {
  renderScreen(job("tj_places_forbidden"), as);
  assert.ok(await screen.findByText("You do not hold the right to this import"));
});

test("addresses kept are counted beside the title and listed with their rows", async () => {
  renderScreen(job("tj_customers"), as);
  assert.ok(await screen.findByText("3 addresses kept"));
  assert.ok(screen.getByText("addressLine1"));
});

test("stopping says both endings where the job does not say how it writes", async () => {
  const { sent } = renderScreen(job("tj_places_run"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Stop" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/If it is all or nothing, nothing is written/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Stop" }));
  assert.ok(await screen.findByText("One moment"));
  assert.equal(call(writes(sent)[0]!), "POST /admin/imports/jobs/tj_places_run/cancel");
});

test("a big all-or-nothing apply is asked about again, and the same approval is sent", async () => {
  let asked = 0;
  const { sent } = renderScreen(job("tj_import"), {
    ...as,
    answer: ({ method, path }) => {
      if (method !== "POST" || !path.endsWith("/apply") || asked++ > 0) return null;
      return {
        ok: false,
        status: 409,
        body: {
          error: {
            code: "CONFLICT",
            key: "transfer.import.division.blocking_apply",
            message: "Too many rows for one go.",
          },
        },
      };
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Check the file" }));
  fireEvent.click(await screen.findByRole("button", { name: "Apply" }, soon));
  const first = await screen.findByRole("alertdialog");
  fireEvent.change(within(first).getByRole("textbox"), { target: { value: "Apply" } });
  fireEvent.click(within(first).getByRole("button", { name: "Apply" }));
  assert.ok(await screen.findByText("This file is big; how should it be applied?"));
  const second = screen.getByRole("alertdialog");
  assert.ok(within(second).getByRole("radio", { name: /Best effort/, checked: true }));
  fireEvent.click(within(second).getByRole("radio", { name: /All or nothing/ }));
  fireEvent.click(within(second).getByRole("button", { name: "Apply" }));
  await waitFor(() => assert.equal(writes(sent).length, 3));
  assert.deepEqual(writes(sent)[2]!.query, { background: "true", acknowledgeBlocking: "true" });
  assert.deepEqual(writes(sent)[2]!.body, writes(sent)[1]!.body);
});

test("why a file was not checked stays on the page, in the server's words", async () => {
  const message = "That file is missing columns this import needs: note.";
  renderScreen(job("tj_places_cancelled"), {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path.endsWith("/preview") ? refusal(400, "BAD_REQUEST", message) : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Check again" }));
  assert.ok(await screen.findByText("The file was not checked"));
  assert.ok(screen.getAllByText(message).length > 0);
});

test("a job that can no longer be checked says so and leads to a new upload", async () => {
  renderScreen(job("tj_places_cancelled"), {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path.endsWith("/preview")
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "transfer.import.preview.not_previewable",
                message: "It can no longer be previewed.",
              },
            },
          }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Check again" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("It can no longer be previewed."));
  assert.equal(
    within(dialog).getByRole("link", { name: "Upload the file again" }).getAttribute("href"),
    "/data/imports/catalog.prices",
  );
});
