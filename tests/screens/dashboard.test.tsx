/** The dashboard: what each tile draws of the server's answer, and what a save sends. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RawResponse, RequestSpec } from "../../src/lib/api/transport.ts";
import { NavigationProvider } from "../../src/lib/navigation/NavigationProvider.tsx";
import { DashboardScreen } from "../../src/screens/dashboard/DashboardScreen.tsx";
import {
  factsOf,
  layoutBody,
  lineOf,
  toWidget,
  type Entry,
  type Tile,
} from "../../src/screens/dashboard/widgets.ts";
import { refusal, renderScreen, type ScreenOptions } from "../support/screen.tsx";

const show = (options: ScreenOptions = {}, wrap = (ui: React.ReactNode) => ui) =>
  renderScreen(wrap(<DashboardScreen title="Dashboard" />), options);
const tile = (more: Partial<Tile>): Tile => ({
  key: "leads.unread",
  title: "Unread leads",
  titleKey: null,
  size: "S",
  category: "leads",
  kind: "stat",
  icon: "inbox",
  color: null,
  config: {},
  data: { kind: "stat", value: 5 },
  error: false,
  cachedAt: "2026-12-21T09:40:00.000Z",
  stale: true,
  ...more,
});
const board = (widgets: Tile[], unavailable: { key: string; title: string | null }[] = []) =>
  ({
    ok: true,
    status: 200,
    body: { range: 30, refresh: "soft", widgets, unavailable },
  }) satisfies RawResponse;
const card = (name: string) => screen.findByRole("region", { name });

test("money keeps the currency it came in, and any other unit is said", () => {
  const data = { value: 1250, unit: "minor_units", currency: "EUR" };
  assert.equal(toWidget(tile({ data })).data?.currency, "EUR");
  const series = {
    groupBy: "day",
    unit: "minor_units",
    currency: "IRT",
    series: [{ t: "2026-12-20", v: 5 }],
  };
  assert.equal(toWidget(tile({ kind: "timeseries", data: series })).data?.currency, "IRT");
  assert.equal(toWidget(tile({ data: { value: 3, unit: "GB" } })).data?.caption, "GB");
  assert.equal(toWidget(tile({ data: { value: 3, spark: [1, 2] } })).kind, "trend");
});

test("money in no one currency is not drawn as a figure in any", () => {
  const stat = toWidget(
    tile({ data: { value: 1250, unit: "minor_units", currency: null, delta: 3 } }),
  );
  assert.ok(stat.data?.value === null);
  assert.ok(stat.data?.currency === undefined);
  assert.ok(stat.data?.delta === undefined);
  const series = toWidget(
    tile({
      kind: "timeseries",
      data: {
        groupBy: "day",
        unit: "minor_units",
        currency: null,
        series: [{ t: "2026-12-20", v: 5 }],
      },
    }),
  );
  assert.deepEqual(series.data?.series, []);
});

test("each recent order is in its own currency, and none is added to another", () => {
  assert.deepEqual(
    factsOf({ orderNumber: "QK-1", totalCents: 620_000, currency: "IRT" }).map(({ is }) => is),
    ["text", "money"],
  );
});

test("an amount whose record names no currency is left out", () => {
  const names = (record: Record<string, unknown>) => factsOf(record).map(({ name }) => name);
  assert.deepEqual(names({ orderNumber: "QK-1", totalCents: 500 }), ["orderNumber"]);
  assert.deepEqual(names({ currency: "EUR", netMinor: 500 }), ["netMinor"]);
  assert.equal(factsOf({ currency: "EUR", netMinor: 500 })[0]?.is, "money");
  assert.deepEqual(names({ currency: "EUR", status: "paid" }), ["currency", "status"]);
});

test("a record is called by its first text, and a row of two is a name and a figure", () => {
  const order = lineOf({ status: "paid", email: "a@example.com", createdAt: "2026-12-21" })!;
  assert.equal(order.lead.name, "email");
  assert.deepEqual(
    order.rest.map(({ name }) => name),
    ["status", "createdAt"],
  );
  const count = lineOf({ status: "paid", count: 3 })!;
  assert.deepEqual([count.lead.name, count.figure?.name, count.rest], ["status", "count", []]);
  assert.equal(lineOf({}), null);
});

test("a save sends a rename, and never the server's own title as one", () => {
  const entries = [{ key: "leads.unread", title: "Unread leads" }] as Entry[];
  const [plain] = layoutBody([toWidget(tile({}))], entries).widgets;
  assert.deepEqual(plain, {
    widgetKey: "leads.unread",
    size: "S",
    title: null,
    color: null,
    config: {},
  });
  const renamed = toWidget(tile({ title: "Waiting", color: "accent-2" }));
  const [kept] = layoutBody([renamed], entries).widgets;
  assert.deepEqual([kept?.title, kept?.color], ["Waiting", "accent-2"]);
});

test("every kind the server sends is drawn", async () => {
  show();
  assert.ok(within(await card("Revenue")).getByText(/12,845/));
  assert.ok(within(await card("System readiness")).getByText("Database"));
  assert.ok(within(await card("Orders by status")).getByText("awaiting_pickup"));
  assert.ok(within(await card("Recent orders")).getByText("QK-10482"));
  assert.match((await card("Recent activity")).textContent ?? "", /published an entry/);
  assert.ok(screen.queryByText(/No renderer registered/) === null);
});

test("a failed widget fails alone, and is asked for again alone", async () => {
  const { sent } = show({
    answer: ({ path }) =>
      path === "/admin/dashboard/"
        ? board([
            tile({}),
            tile({ key: "users.count", title: "User count", data: null, error: true }),
          ])
        : null,
  });
  const failed = await card("User count");
  assert.ok(within(await card("Unread leads")).getByText("5"));
  fireEvent.click(within(failed).getByRole("button", { name: "Try again" }));
  assert.ok(await within(failed).findByText("4,812"));
  const asked = sent.find(({ path }) => path === "/admin/dashboard/widgets/users.count");
  assert.deepEqual(asked?.query, { range: "30", refresh: "hard" });
});

test("another window is asked for, and the figures of the last one are not left under it", async () => {
  const { sent } = show();
  assert.ok(within(await card("Revenue")).getByText(/12,845/));
  fireEvent.click(screen.getByRole("radio", { name: "90 days" }));
  await waitFor(() => assert.ok(screen.queryByText(/12,845/) === null));
  assert.ok(within(await card("Revenue")).getByText(/38,535/));
  // The board's own call; the catalogue and the names in the feed are asked for beside it.
  const boards = sent.filter(({ path }) => /\/admin\/dashboard\/?$/.test(path));
  assert.equal(boards.at(-1)?.query?.range, "90");
});

test("a dashboard that is refused is refused whole", async () => {
  show({ answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

const arrange = async (options: ScreenOptions = {}) => {
  const view = show(options);
  await card("Revenue");
  fireEvent.click(screen.getByRole("button", { name: "Customize" }));
  await screen.findByRole("button", { name: "Add New signups" });
  return view;
};
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

test("tiles are added, moved, resized and taken off, and saved in one request", async () => {
  const { sent } = await arrange();
  press("Add New signups");
  assert.ok(within(await card("New signups")).getByText(/^342/));
  press("Take Orders by status off");
  press("Move Waiting for a reply earlier");
  const sizes = screen.getByRole("radiogroup", { name: "Size of Revenue" });
  assert.ok(within(sizes).queryByRole("radio", { name: "Small" }) === null);
  fireEvent.click(within(sizes).getByRole("radio", { name: "Large" }));
  press("Save layout");
  await waitFor(() => assert.ok(sent.some(({ method }) => method === "PUT")));
  const { widgets } = sent.find(({ method }) => method === "PUT")!.body as {
    widgets: { widgetKey: string; size: string; title: string | null }[];
  };
  assert.deepEqual(
    widgets.slice(0, 2).map(({ widgetKey, size, title }) => [widgetKey, size, title]),
    [
      ["leads.unread", "S", "Waiting for a reply"],
      ["sales.revenue", "L", null],
    ],
  );
  assert.equal(widgets.at(-1)?.widgetKey, "users.signups");
  assert.ok(!widgets.some(({ widgetKey }) => widgetKey === "orders.by_status"));
  assert.ok(await screen.findByRole("button", { name: "Customize" }));
});

test("the way back is to the saved layout, and nothing is sent", async () => {
  const { sent } = await arrange();
  press("Take Revenue off");
  await waitFor(() => assert.ok(screen.queryByRole("region", { name: "Revenue" }) === null));
  press("Back to the saved layout");
  assert.ok(await card("Revenue"));
  assert.ok(sent.every(({ method }) => method === "GET"));
});

test("a refused save keeps the draft and says why", async () => {
  await arrange({
    answer: ({ method }) =>
      method === "PUT" ? refusal(422, "UNPROCESSABLE", "Unknown widget.") : null,
  });
  press("Take Revenue off");
  press("Save layout");
  assert.ok(await screen.findByText("Unknown widget."));
  assert.ok(screen.getByRole("button", { name: "Back to the saved layout" }));
  assert.ok(screen.queryByRole("region", { name: "Revenue" }) === null);
});

test("a saved tile that is no longer allowed is named", async () => {
  show({
    answer: ({ path }) =>
      path === "/admin/dashboard/" ? board([tile({})], [{ key: "x.y", title: "Payouts" }]) : null,
  });
  assert.ok(await screen.findByText(/switched off: Payouts/));
});

test("it reads in Persian", async () => {
  show({ locale: "fa" });
  assert.ok(await screen.findByRole("button", { name: "شخصی‌سازی" }));
  assert.ok((await screen.findAllByText("سالم")).length > 0);
});

test("the activity feed reads as sentences, with no keys or ids in it", async () => {
  show();
  const feed = await card("Recent activity");
  await waitFor(() => assert.match(feed.textContent ?? "", /Negar Rezaei published an entry/));
  const text = feed.textContent ?? "";
  assert.match(text, /The system applied a ready-made setup/);
  assert.match(text, /An admin created a coupon/);
  // A verb and a type the panel has no word for still read as a sentence.
  assert.match(text, /The system recorded a change to a record/);
  for (const raw of ["recipe.applied", "entry.publish", "cmxz", "usr_", "ent_", "ledger"]) {
    assert.ok(!text.includes(raw), `the feed shows "${raw}"`);
  }
  const links = within(feed)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));
  assert.ok(links.includes("/people/users/usr_negar"));
  assert.ok(links.includes("/system/records/entry/ent_winter_guide"));
});

test("a card is called what the server calls it, and its comparison is in Persian", async () => {
  show({ locale: "fa" });
  const revenue = await card("Revenue");
  assert.match(revenue.textContent ?? "", /نسبت به ۳۰ روز قبل/);
  assert.ok(within(await card("System readiness")).getByText("پایگاه داده"));
  // A tile the operator renamed keeps the name they gave it.
  assert.ok(await card("Waiting for a reply"));
  assert.ok(!(document.body.textContent ?? "").includes("vs previous"));
});

test("in Persian, a save still sends no title for a tile nobody renamed", async () => {
  const { sent } = show({ locale: "fa" });
  await card("Revenue");
  fireEvent.click(screen.getByRole("button", { name: "شخصی‌سازی" }));
  await screen.findByRole("button", { name: "افزودن «New signups»" });
  // The server's heading, and not the key it sorts by.
  assert.ok(screen.getByText("Users"));
  const sizes = screen.getByRole("radiogroup", { name: "اندازهٔ Revenue" });
  fireEvent.click(within(sizes).getByRole("radio", { name: "بزرگ" }));
  fireEvent.click(screen.getByRole("button", { name: "افزودن «New signups»" }));
  fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ چیدمان" }));
  await waitFor(() => assert.ok(sent.some(({ method }) => method === "PUT")));
  const { widgets } = sent.find(({ method }) => method === "PUT")!.body as {
    widgets: { widgetKey: string; title?: string | null }[];
  };
  const titleOf = (key: string) => widgets.find(({ widgetKey }) => widgetKey === key)?.title;
  assert.ok(titleOf("sales.revenue") === null, "the server's own title was saved as a rename");
  assert.ok(titleOf("users.signups") === null);
  assert.equal(titleOf("leads.unread"), "Waiting for a reply");
});

test("a setting's choices read as words, and still save their value", async () => {
  await arrange();
  press("Add User count");
  press("Settings of User count");
  const select = await screen.findByRole("combobox");
  assert.ok(within(select).getByRole("option", { name: "Everyone" }));
  assert.equal(
    (within(select).getByRole("option", { name: "Admins" }) as HTMLOptionElement).value,
    "ADMIN",
  );
});

test("the title says who it is for and what day it is, in the operator's calendar", async () => {
  show();
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Dashboard" }));
  await waitFor(() => assert.ok(screen.getByText(/^Hello, Op\s•\s\w+day,\s/)));
});

test("in Persian, the greeting and the date are Persian", async () => {
  show({ locale: "fa" });
  await waitFor(() => assert.ok(screen.getByText(/^سلام،\s\u2066?Op\u2069?\s•\s.+\s[۰-۹]{4}$/)));
});

test("the window is one choice beside the title, and the board has one age and one refresh", async () => {
  const { sent } = show();
  await card("Revenue");
  const windows = screen.getByRole("radiogroup", { name: "Time window" });
  assert.equal(
    within(windows).getByRole("radio", { name: "30 days" }).getAttribute("aria-checked"),
    "true",
  );
  // No card has its own refresh or its own age.
  assert.equal(screen.queryByRole("button", { name: /^Refresh Revenue/ }), null);
  assert.equal(screen.queryByText(/^Cached/), null);
  const refresh = await screen.findByRole("button", { name: /^Refresh all\s*Updated .+/ });
  fireEvent.click(refresh);
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) => /\/admin\/dashboard\/?$/.test(path) && query?.refresh === "hard",
      ),
    ),
  );
});

test("the menu's counters are tiles with their number on top, and say where they come from", async () => {
  show({}, (ui) => (
    <NavigationProvider
      sections={[
        {
          key: "shop",
          items: [
            { key: "orders", label: "Orders waiting", path: "/orders", badge: 12 },
            { key: "posts", label: "Posts", path: "/posts" },
          ],
        },
      ]}
    >
      {ui}
    </NavigationProvider>
  ));
  const waiting = await screen.findByRole("region", { name: "Needs action" });
  assert.ok(within(waiting).getByText("From the menu's counters"));
  const counter = within(waiting).getByRole("link", { name: /12\s*Orders waiting/ });
  assert.equal(counter.getAttribute("href"), "/orders");
  assert.equal(within(waiting).queryByText("Posts"), null);
});

const contentByStatus = tile({
  key: "content.by_status",
  title: "Content by status",
  kind: "list",
  data: {
    kind: "list",
    items: [
      { label: "Draft", value: 0 },
      { label: "Published", value: 45 },
    ],
  },
});

test("counts by status are rows with a colour and a bar, read by their number", async () => {
  show({
    answer: ({ path }) => (path === "/admin/dashboard/" ? board([contentByStatus]) : null),
  });
  const rows = within(await card("Content by status")).getAllByRole("listitem");
  assert.equal(rows.length, 2);
  assert.match(rows[1]!.textContent ?? "", /Published\s*45/);
  assert.ok(rows[1]!.querySelector(".bg-success"), "a published row is not green");
  assert.ok(rows[0]!.querySelector(".bg-foreground-subtle"), "a draft row is not neutral");
});

test("a status the server words itself is shown so, and coloured by its key", async () => {
  const item = (key: string, label: string, value: number) => ({
    label,
    labelKey: `content_widget.content_by_status.item.${key}`,
    value,
  });
  const items = [item("draft", "پیش‌نویس", 0), item("published", "منتشرشده", 45)];
  const worded = { ...contentByStatus, data: { kind: "list", items } };
  show({
    locale: "fa",
    answer: ({ path }) => (path === "/admin/dashboard/" ? board([worded]) : null),
  });
  const rows = within(await card("Content by status")).getAllByRole("listitem");
  assert.equal(rows.length, 2);
  assert.match(rows[1]!.textContent ?? "", /^منتشرشده\s*۴۵$/);
  assert.ok(rows[1]!.querySelector(".bg-success"), "a published row is not green");
});

test("in Persian, the status rows use the panel's words", async () => {
  show({
    locale: "fa",
    answer: ({ path }) => (path === "/admin/dashboard/" ? board([contentByStatus]) : null),
  });
  const rows = within(await card("Content by status")).getAllByRole("listitem");
  assert.match(rows[1]!.textContent ?? "", /منتشرشده\s*۴۵/);
});

const readiness = (data: Record<string, unknown>) =>
  tile({ key: "system.readiness", title: "System readiness", kind: "status", data });

test("readiness says all is well in one line, and otherwise which check is not", async () => {
  const ok = show({
    answer: ({ path }) =>
      path === "/admin/dashboard/"
        ? board([
            readiness({
              kind: "status",
              state: "ok",
              checks: [
                { name: "Database", state: "ok" },
                { name: "Redis", state: "ok" },
              ],
            }),
          ])
        : null,
  });
  assert.ok(within(await card("System readiness")).getByText("Everything is working"));
  ok.unmount();

  show({
    answer: ({ path }) =>
      path === "/admin/dashboard/"
        ? board([
            readiness({
              kind: "status",
              state: "down",
              checks: [
                { name: "Database", state: "ok" },
                { name: "Redis", label: "Cache", state: "down", detail: "timeout" },
              ],
            }),
          ])
        : null,
  });
  const card2 = await card("System readiness");
  assert.ok(within(card2).getByText("Needs attention: Cache"));
  assert.ok(within(card2).getByText("Down"));
  assert.ok(within(card2).getByText("timeout"));
  assert.equal(within(card2).queryByText("Everything is working"), null);
});

const security = tile({
  key: "security.account",
  title: "My account security",
  size: "M",
  category: "security",
  kind: "list",
  data: {
    kind: "list",
    items: [
      {
        ip: "203.0.113.9",
        device:
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0 Safari/537.36",
        at: "2026-12-21T09:30:00.000Z",
      },
      { ip: "203.0.113.10", device: "node", at: "2026-12-21T08:30:00.000Z" },
    ],
  },
});
const published = tile({
  key: "content.recently_published",
  title: "Recently published",
  size: "M",
  category: "content",
  kind: "list",
  data: {
    kind: "list",
    items: [{ title: "Getting started", type: "blog-post", at: "2026-12-21T09:30:00.000Z" }],
  },
});
const types = {
  ok: true,
  status: 200,
  body: {
    contentTypes: [{ id: "cty_blog", key: "blog-post", name: "Blog post" }],
    total: 1,
    page: 1,
    pageSize: 100,
  },
} satisfies RawResponse;

test("a device is said as its browser on its system, and a script as a dash", async () => {
  show({
    locale: "fa",
    answer: ({ path }) => (path === "/admin/dashboard/" ? board([security]) : null),
  });
  assert.ok(await screen.findByText("Chrome روی Linux"));
  assert.ok(screen.getByText("—"));
  assert.equal(screen.queryByText("node"), null);
});

test("a content type is named where the role may read the types, and keyed where not", async () => {
  const answer = ({ path }: RequestSpec) =>
    path === "/admin/dashboard/"
      ? board([published])
      : path.startsWith("/admin/content-types")
        ? types
        : null;
  const first = show({ permissions: ["content_types.list"], answer });
  assert.ok(await screen.findByText("Blog post"));
  first.unmount();
  const { sent } = show({ permissions: ["cases.*"], answer });
  assert.ok(await screen.findByText("blog-post"));
  assert.deepEqual(
    sent.filter(({ path }) => path.startsWith("/admin/content-types")),
    [],
  );
});
