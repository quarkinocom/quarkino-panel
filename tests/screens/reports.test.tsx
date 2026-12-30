/** Reports: what is asked, what is drawn of the answer, and what a schedule sends. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { refuse } from "../../src/lib/api/fixtures/screen-answers.ts";
import type { RequestSpec } from "../../src/lib/api/transport.ts";
import type { Reading } from "../../src/lib/pages/binding.ts";
import {
  addressOf,
  askOf,
  clockOf,
  drawingsOf,
  figuresOf,
  minuteOf,
  openedBy,
  periodName,
  scheduleBody,
  scheduleValues,
  spanOf,
  type Report,
  type Result,
} from "../../src/screens/reports/reports.ts";
import { ReportsScreen } from "../../src/screens/reports/ReportsScreen.tsx";
// The screen loads a report and a schedule's edit when drawn. Loaded here first, so a test waits on
// the server's answer and not on the module being compiled.
import "../../src/screens/reports/ReportView.tsx";
import "../../src/screens/reports/ScheduleEdit.tsx";
import { ClockProvider } from "../../src/hooks/useNow.tsx";
import { refusal, renderScreen, type ScreenOptions } from "../support/screen.tsx";

const REVENUE = "commerce.revenue_over_time";
const show = (ui: React.ReactElement, options: ScreenOptions = {}) =>
  renderScreen(ui, { permissions: ["users.list"], ...options });
const report = (key: string, options?: ScreenOptions) =>
  show(<ReportsScreen view="report" params={{ key }} />, options);
const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => ({ call: `${method} ${path}`, body }));
const runs = (sent: readonly RequestSpec[]) =>
  sent.filter(({ path }) => path === `/admin/reports/${REVENUE}`).map(({ query }) => query);

const reading: Reading = {
  locale: "en",
  words: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key),
  money: (minor, currency) => `${minor} ${currency}`,
};
const answer = (more: Partial<Result>): Result => ({
  key: "k",
  label: "K",
  calendar: "gregory",
  granularity: "month",
  timeZone: "UTC",
  filters: {},
  meta: {},
  columns: [],
  rows: [],
  rowCount: 0,
  series: [],
  window: { from: "2026-12-01", to: "2026-12-31" },
  cache: { cached: true, cachedAt: "", ageSeconds: 0, ttlSeconds: 0, periodClosed: false },
  ...more,
});

test("a question goes into the address and comes back whole", () => {
  const ask = {
    from: "2026-12-01",
    to: "2026-12-20",
    granularity: "day",
    calendar: "persian",
    compare: "previous_year",
    filters: { currency: "EUR" },
    page: 2,
  } as const;
  assert.deepEqual(askOf(addressOf(ask)), ask);
  assert.deepEqual(askOf(new URLSearchParams("from=yesterday&group=week&page=-3")), {
    from: undefined,
    to: undefined,
    granularity: undefined,
    calendar: undefined,
    compare: "none",
    filters: {},
    page: 1,
  });
});

test("a period covers its own days, in its own calendar", () => {
  assert.deepEqual(spanOf("2026-Q1", "gregory"), { from: "2026-01-01", to: "2026-03-31" });
  assert.deepEqual(spanOf("2026-02", "gregory"), { from: "2026-02-01", to: "2026-02-28" });
  assert.deepEqual(spanOf("1405-09", "persian"), { from: "2026-11-22", to: "2026-12-21" });
  assert.equal(spanOf("Oak chair", "gregory"), null);
  assert.equal(periodName("2026-12", "gregory", "en"), "December 2026");
  assert.equal(periodName("Oak chair", "gregory", "en"), "Oak chair");
});

test("a clock is minutes past midnight, both ways", () => {
  assert.equal(clockOf(375), "06:15");
  assert.equal(minuteOf("06:15"), 375);
  assert.equal(minuteOf("24:00"), undefined);
});

test("two units are two charts, and money is drawn in whole units", () => {
  const points = [{ t: "2026-12", v: 1250 }];
  const drawings = drawingsOf(
    answer({
      series: [
        {
          key: "net",
          label: "Net",
          axis: "time",
          unit: "money",
          currency: "EUR",
          minorUnits: true,
          points,
        },
        { key: "orders", label: "Orders", axis: "time", unit: "integer", points },
      ],
    }),
    reading,
  );
  assert.deepEqual(
    drawings.map(({ title, currency, series }) => [title, currency, series[0]!.data]),
    [
      ["Net", "EUR", [12.5]],
      ["Orders", undefined, [1250]],
    ],
  );
});

test("an amount nobody gave a currency is not shown as one", () => {
  const meta = { windowNetMinor: 900, windowOrders: 3, basisNote: "Net of returns." };
  assert.deepEqual(
    figuresOf(answer({ meta }), reading).map(({ id }) => id),
    ["windowOrders"],
  );
});

test("a figure opens only where the row says whose it is", () => {
  const own: Report = { drillThrough: { keys: ["entryId"], measures: ["orders"] } };
  const orders = { key: "orders", label: "Orders" };
  assert.deepEqual(openedBy(own, orders, { entryId: "e1", orders: 2 }, "2")?.cell, {
    "cell.entryId": "e1",
  });
  assert.equal(openedBy(own, orders, { entryId: null, orders: 2 }, "2"), null);
  assert.equal(openedBy(own, { key: "net" }, { entryId: "e1", net: 2 }, "2"), null);
});

test("a schedule sends all of itself, and the day only of its own cadence", () => {
  const values = {
    ...scheduleValues(undefined),
    name: " Weekly ",
    reportKey: "k",
    recipientIds: ["u"],
    dayOfMonth: 4,
  };
  assert.deepEqual(scheduleBody(values), {
    name: "Weekly",
    reportKey: "k",
    cadence: "WEEKLY",
    dayOfWeek: 1,
    dayOfMonth: null,
    sendAtMinute: 360,
    rangeDays: null,
    granularity: null,
    calendar: null,
    filters: {},
    format: "CSV",
    recipientIds: ["u"],
    anomalyRule: null,
  });
  const rule = { anomaly: true, metric: "k|net", belowPercent: 20 };
  assert.deepEqual(scheduleBody({ ...values, ...rule }).anomalyRule, {
    metric: "net",
    comparison: "previous_period",
    band: { belowPercent: 20 },
    reAlert: "once_until_recovered",
  });
});

test("the list says what each report can do, and leads to it", async () => {
  show(<ReportsScreen view="list" />);
  const row = await screen.findByRole("row", { name: /Best sellers/ });
  assert.ok(within(row).getByText("Opens records"));
  assert.ok(screen.getByRole("row", { name: /Customer/ }));
});

test("a report draws the server's figures, its table and how old they are", async () => {
  report(REVENUE);
  assert.ok(await screen.findByRole("heading", { name: "Revenue over time" }));
  const table = await screen.findByRole("table", { name: "Revenue over time" });
  assert.ok(within(table).getByText("December 2026"));
  assert.ok(within(table).getByText(/13,100/));
  assert.ok(screen.getByText("Held"));
  assert.ok(screen.getByText("Yalda sale from 16 December."));
});

/** Noon in Tehran on 20 December 2026: the window's default ends that day. */
const NOON = Date.UTC(2026, 11, 20, 8, 30);
const pinned = (key: string, options?: ScreenOptions) =>
  show(
    <ClockProvider now={NOON}>
      <ReportsScreen view="report" params={{ key }} />
    </ClockProvider>,
    options,
  );

test("running it asks what the form says", async () => {
  const { sent } = pinned(REVENUE);
  await screen.findByRole("table", { name: "Revenue over time" });
  fireEvent.change(screen.getByLabelText("Compare with"), {
    target: { value: "previous_period" },
  });
  fireEvent.change(screen.getByLabelText(/^Currency/), { target: { value: "EUR" } });
  assert.equal(runs(sent).length, 1);
  fireEvent.click(screen.getByRole("button", { name: "Run" }));
  await waitFor(() => assert.equal(runs(sent).length, 2));
  // The window the form showed is the one sent, its end included.
  assert.deepEqual(runs(sent)[1], {
    currency: "EUR",
    from: "2026-09-22",
    to: "2026-12-20",
    windowCalendar: "gregory",
    compare: "previous_period",
    page: "1",
    pageSize: "50",
  });
  assert.ok(await screen.findByText(/Before: 0/));
});

test("the report is the page's name, and its acts are in the header", async () => {
  const { pushed } = pinned(REVENUE);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Revenue over time" }));
  const header = screen.getByRole("heading", { level: 1 }).closest("header")!;
  assert.ok(within(header).getByRole("button", { name: "Compute again" }));
  assert.ok(within(header).getByRole("button", { name: "Export" }));
  fireEvent.keyDown(within(header).getByRole("button", { name: /Revenue over time/ }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Schedules of this report" }));
  assert.deepEqual(pushed, ["/data/reports/schedules"]);
});

test("a window with only a start runs to today", async () => {
  const { sent } = pinned(REVENUE, { search: "from=2026-12-01" });
  await screen.findByRole("table", { name: "Revenue over time" });
  fireEvent.click(screen.getByRole("button", { name: "Run" }));
  await waitFor(() => assert.equal(runs(sent).length, 2));
  assert.equal(runs(sent)[1]!.from, "2026-12-01");
  assert.equal(runs(sent)[1]!.to, "2026-12-20");
});

test("computing it again says so to the server", async () => {
  const { sent } = report(REVENUE);
  await screen.findByRole("table", { name: "Revenue over time" });
  fireEvent.click(screen.getByRole("button", { name: "Compute again" }));
  assert.ok(await screen.findByText("Just computed"));
  assert.equal(runs(sent).at(-1)?.refresh, "hard");
});

test("a report that is not theirs is not there", async () => {
  report("nope");
  assert.ok(await screen.findByText("There is no such report for you."));
});

test("a refused run keeps the question on the page", async () => {
  report(REVENUE, {
    answer: ({ path }) =>
      path === `/admin/reports/${REVENUE}`
        ? refusal(400, "BAD_REQUEST", "No such currency.")
        : null,
  });
  assert.ok(await screen.findByText("No such currency."));
  assert.ok(screen.getByRole("form", { name: "The question" }));
});

test("a window the server refuses as backwards is said on the window, not as a failed page", async () => {
  report(REVENUE, { search: "from=2026-12-10&to=2026-12-01" });
  const question = await screen.findByRole("form", { name: "The question" });
  assert.ok(await within(question).findByText("The window starts after it ends."));
  assert.ok(screen.queryByRole("button", { name: "Try again" }) === null);
  assert.ok(screen.queryByRole("table", { name: "Revenue over time" }) === null);
});

test("a figure opens its records, and says when they have moved", async () => {
  report("commerce.best_sellers");
  fireEvent.click(await screen.findByRole("button", { name: "Records behind Orders: 41" }));
  const records = await screen.findByRole("dialog");
  assert.ok(await within(records).findByText("Q-1000"));
  fireEvent.click(within(records).getByRole("button", { name: "Close" }));
  fireEvent.click(await screen.findByRole("button", { name: "Records behind Orders: 33" }));
  assert.ok(await screen.findByText("The figures have moved"));
});

test("a heavy report is watched until its answer is there", async () => {
  report("people.customer_value");
  assert.ok(await screen.findByText("Being computed"));
});

test("a run that failed says why, and can be asked again", async () => {
  report("people.customer_value", {
    answer: ({ path }) =>
      path === "/admin/reports/runs/run_1"
        ? { ok: true, status: 200, body: { id: "run_1", status: "failed", reason: "timed out" } }
        : null,
  });
  assert.ok(await screen.findByText("The computation failed"));
  assert.ok(screen.getByText("timed out"));
});

test("an export leaves who people are out until it is ticked", async () => {
  const { sent } = report("people.customer_value");
  fireEvent.click(await screen.findByRole("button", { name: "Export" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Build the file" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "POST /admin/reports/people.customer_value/export",
    body: { format: "csv", columns: ["orders", "spentMinor", "currency"], filters: {} },
  });
});

test("only its author may change a note", async () => {
  report(REVENUE);
  await screen.findByText("Yalda sale from 16 December.");
  assert.ok(screen.queryByRole("button", { name: "Edit" }) === null);
});

test("a note is about a period of the report", async () => {
  const { sent } = report(REVENUE);
  fireEvent.click(await screen.findByRole("button", { name: "Add a note" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Period/), {
    target: { value: "2026-11-01/2026-11-30" },
  });
  fireEvent.change(within(dialog).getByLabelText(/^Note/), { target: { value: "Quiet month" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    periodStart: "2026-11-01",
    periodEnd: "2026-11-30",
    granularity: "month",
    body: "Quiet month",
    isPinned: false,
  });
});

test("a schedule that was switched off says why, and its runs are listed", async () => {
  show(<ReportsScreen view="schedule" params={{ id: "rsc_monthly" }} />);
  assert.ok(await screen.findByText("its creator may no longer run this report"));
  assert.ok(screen.getByText(/Day 1 of the month/));
});

test("a schedule's filters go by the names its report gives them", async () => {
  show(<ReportsScreen view="schedule" params={{ id: "rsc_weekly" }} />);
  assert.ok(await screen.findByText("Currency: EUR"));
});

test("an edit sends the whole schedule back", async () => {
  const { sent } = show(<ReportsScreen view="schedEdit" params={{ id: "rsc_weekly" }} />);
  fireEvent.change(await screen.findByDisplayValue("Weekly revenue"), {
    target: { value: "Monday revenue" },
  });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [{ call, body }] = writes(sent) as [{ call: string; body: Record<string, unknown> }];
  assert.equal(call, "PUT /admin/report-schedules/rsc_weekly");
  assert.equal(body.name, "Monday revenue");
  assert.deepEqual(body.filters, { currency: "EUR" });
  assert.deepEqual(body.recipientIds, ["usr_amir"]);
  assert.equal(body.dayOfWeek, 1);
});

test("each schedule says how its last run went, and its page says what was delivered", async () => {
  show(<ReportsScreen view="schedules" />);
  assert.ok((await screen.findAllByText("Sent")).length > 0);
  assert.ok(screen.getAllByText("Skipped").length > 0);
});

test("a schedule's page names its last run, a skipped one too, with what it delivered", async () => {
  show(<ReportsScreen view="schedule" params={{ id: "rsc_monthly" }} />);
  assert.ok(await screen.findByText("Last run: Skipped"));
  assert.ok(screen.getByText(/Skipped · 0 delivered, 1 refused\. It was not sent\. its creator/));
});

test("in Persian a report is named and described in the server's Persian", async () => {
  show(<ReportsScreen view="list" />, { locale: "fa" });
  const row = await screen.findByRole("row", { name: /پرفروش‌ها/ });
  assert.ok(within(row).getByText("پرفروش‌ترین‌های این بازه."));
  assert.equal(screen.queryByText("Best sellers"), null);
  assert.equal(screen.queryByText("What sold most in the window."), null);
});

test("a report's filters and their choices are named by the server", async () => {
  report("commerce.best_sellers");
  const measure = (await screen.findByLabelText(/^Ranked by/)) as HTMLSelectElement;
  const shown = [...measure.options].map(({ textContent }) => textContent);
  assert.ok(shown.includes("Revenue"));
  assert.ok(shown.includes("Units sold"));
  assert.ok(!shown.includes("revenue"));
  assert.equal(screen.queryByText("measure"), null);
});

test("a filter the server refuses is marked where it was typed", async () => {
  report("commerce.best_sellers", {
    answer: ({ path }) =>
      path === "/admin/reports/commerce.best_sellers"
        ? refuse(400, "BAD_REQUEST", "report.filter_invalid", "“Rows” must be a whole number.", {
            filter: "limit",
            report: "commerce.best_sellers",
          })
        : null,
  });
  const rows = await screen.findByLabelText(/^Rows/);
  await waitFor(() => assert.equal(rows.getAttribute("aria-invalid"), "true"));
});

test("the categories are tabs with how many reports each holds, and a tab narrows the list", async () => {
  show(<ReportsScreen view="list" />);
  const all = await screen.findByRole("tab", { name: /^All/ });
  assert.match(all.textContent ?? "", /4/);
  // In the catalogue's own order and words.
  assert.deepEqual(
    screen.getAllByRole("tab").map((tab) => tab.textContent?.replace(/\d+/g, "").trim()),
    ["All", "Sales", "Tax", "Customers"],
  );
  const sales = screen.getByRole("tab", { name: /^Sales/ });
  assert.match(sales.textContent ?? "", /2/);
  assert.match(screen.getByRole("tab", { name: /^Customers/ }).textContent ?? "", /1/);
  fireEvent.mouseDown(sales);
  fireEvent.click(sales);
  await waitFor(() => assert.equal(screen.queryByRole("row", { name: /Customer value/ }), null));
  assert.ok(screen.getByRole("row", { name: /Best sellers/ }));
});

test("a report's description is cut to one line, and kept whole for a hover", async () => {
  show(<ReportsScreen view="list" />);
  const row = await screen.findByRole("row", { name: /Best sellers/ });
  // The words are isolated in their own direction; the line around them is what is cut.
  const description = within(row).getByText("What sold most in the window.").parentElement!;
  assert.ok(description.className.includes("line-clamp-1"));
  assert.equal(description.getAttribute("title"), description.textContent);
});

test("the totals of several currencies stand apart and are never added", async () => {
  report("commerce.tax_by_period");
  const totals = await screen.findByRole("table", { name: "Totals of the window, per currency" });
  const rows = within(totals).getAllByRole("row");
  assert.equal(rows.length, 3);
  assert.match(rows[1]!.textContent ?? "", /^AED.*9,200.*460/);
  assert.match(rows[2]!.textContent ?? "", /^EUR.*7,400.*1,406/);
  assert.ok(screen.getByText("Each currency has its own total"));
});

test("a count of one currency is not shown as the whole window's when there are several", () => {
  const several = answer({
    meta: { windowCurrency: "EUR", windowNetMinor: 100, windowOrders: 4 },
    totalsByCurrency: [
      { currency: "EUR", orders: 4 },
      { currency: "AED", orders: 9 },
    ],
  });
  assert.deepEqual(
    figuresOf(several, reading).map(({ id }) => id),
    ["windowNetMinor"],
  );
});

test("a schedule whose maker lost the right leads to a new one", async () => {
  show(<ReportsScreen view="schedule" params={{ id: "rsc_monthly" }} />);
  await screen.findByRole("heading", { level: 1, name: "Best sellers for buying" });
  const menu = screen
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu");
  const direct = screen.queryByRole("button", { name: "Switch on" });
  if (direct) fireEvent.click(direct);
  else {
    fireEvent.keyDown(menu!, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Switch on" }));
  }
  const asked = await screen.findByRole("alertdialog");
  fireEvent.click(within(asked).getByRole("button", { name: "Switch on" }));
  assert.ok(await screen.findByText("“Best sellers for buying” was not switched on"));
  assert.equal(
    screen.getByRole("link", { name: "Make a new one" }).getAttribute("href"),
    "/data/reports/schedules/new?report=commerce.best_sellers",
  );
});

test("another organisation's schedule is only read, with the way to act there", async () => {
  show(<ReportsScreen view="schedule" params={{ id: "rsc_south" }} />, {
    workspaceId: "org_ws-north",
  });
  assert.ok(await screen.findByText("This schedule belongs to “South”"));
  assert.ok(await screen.findByRole("button", { name: "Act in “South”" }));
  assert.equal(screen.queryByRole("link", { name: "Edit" }), null);
});

test("a schedule that is there already is refused with the way to it", async () => {
  show(<ReportsScreen view="schedEdit" params={{ id: "rsc_weekly" }} />);
  fireEvent.change(await screen.findByDisplayValue("Weekly revenue"), {
    target: { value: "Monthly VAT" },
  });
  fireEvent.submit(document.querySelector("form")!);
  const twin = await screen.findByRole("link", { name: "Open “Monthly VAT”" });
  assert.equal(twin.getAttribute("href"), "/data/reports/schedules/rsc_south");
});

test("an export over the hourly limit says when there can be one", async () => {
  report(REVENUE, {
    answer: ({ method, path }) =>
      method === "POST" && path.endsWith("/export")
        ? {
            ...refusal(429, "RATE_LIMITED", "Too many files."),
            retryAfter: "700",
          }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Export" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText(/Too many files\. No new file for 12 minutes\./));
});
