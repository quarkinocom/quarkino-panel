/**
 * How a team's queue is shared, its hours and limits, an agent's own limit, and the
 * widgets a site carries: what is written is what is sent, and only that.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { refuse } from "../../src/lib/api/fixtures/screen-answers.ts";
import { HelpdeskSettingsScreen } from "../../src/screens/helpdesk-settings/HelpdeskSettingsScreen.tsx";
import {
  dateProblems,
  officeHoursOf,
  placeOf,
  readHours,
  weekOf,
} from "../../src/screens/helpdesk-settings/hours.ts";
import {
  questionRows,
  questionsOf,
  type Config,
} from "../../src/screens/helpdesk-settings/widgets.ts";
import { renderScreen } from "../support/screen.tsx";

const as = { permissions: ["helpdesk_settings.*", "helpdesk_conversations.*", "departments.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const support = { id: "dep_support" };

test("hours are read as they are typed, in either digits, and told what is wrong", () => {
  assert.deepEqual(readHours("09:00-13:00، ۱۴:۰۰–۱۸:۰۰"), {
    intervals: [
      [540, 780],
      [840, 1080],
    ],
  });
  assert.deepEqual(readHours(" "), { intervals: [] });
  assert.deepEqual(readHours("00:00-24:00"), { intervals: [[0, 1440]] });
  assert.deepEqual(readHours("nine to five"), { problem: "hours-unreadable" });
  assert.deepEqual(readHours("25:00-26:00"), { problem: "hours-unreadable" });
  assert.deepEqual(readHours("13:00-09:00"), { problem: "hours-backwards" });
  assert.deepEqual(readHours("09:00-13:00, 12:00-15:00"), { problem: "hours-overlap" });
});

test("nothing written is always open, also beside a date that differs", () => {
  assert.equal(officeHoursOf("UTC", {}, []), null);
  const hours = officeHoursOf("UTC", {}, [{ date: "2027-03-21", hours: "" }])!;
  assert.deepEqual(hours.weekly.fri, [[0, 1440]]);
  assert.deepEqual(hours.holidays, [{ date: "2027-03-21", intervals: [] }]);
  // A day left empty beside others is a day off.
  assert.deepEqual(officeHoursOf("UTC", { sat: "09:00-10:00" }, [])!.weekly, {
    sat: [[540, 600]],
  });
  assert.equal(weekOf(hours).fri, "00:00-24:00");
  assert.deepEqual(
    dateProblems([
      { date: "2027-03-21", hours: "" },
      { date: "2027-03-21", hours: "" },
      { date: null, hours: "" },
    ]),
    [null, "date-twice", "date-missing"],
  );
  assert.deepEqual(placeOf("weekly.sat.0"), { day: "sat" });
  assert.deepEqual(placeOf("holidays.2.date"), { date: 2 });
  assert.deepEqual(placeOf("timeZone"), {});
});

test("a question keeps its key, its other languages and its choices' values", () => {
  const config: Config = {
    preChat: {
      fields: [
        {
          key: "about",
          type: "select",
          label: { fa: "دربارهٔ چه", en: "About" },
          options: [{ value: "order", label: { fa: "سفارش", en: "An order" } }],
        },
      ],
    },
  };
  const [row] = questionRows(config, "en");
  assert.equal(row!.choices, "An order");
  const [same, added] = questionsOf(
    [
      { ...row!, question: "What about", choices: "An order, A return" },
      { question: "Name", type: "text", required: "offline_only", choices: "" },
    ],
    config,
    "en",
  );
  assert.deepEqual(same, {
    key: "about",
    type: "select",
    required: false,
    label: { fa: "دربارهٔ چه", en: "What about" },
    options: [
      { value: "order", label: { fa: "سفارش", en: "An order" } },
      { value: "option", label: { en: "A return" } },
    ],
  });
  assert.deepEqual(added, {
    key: "text",
    type: "text",
    required: "offline_only",
    label: { en: "Name" },
  });
});

test("only what was changed of a team's settings is sent, and an emptied limit is cleared", async () => {
  const { sent } = renderScreen(
    <HelpdeskSettingsScreen view="team" editing params={support} />,
    as,
  );
  fireEvent.click(await screen.findByRole("radio", { name: /In turn/ }));
  fireEvent.change(screen.getByRole("textbox", { name: /Queue limit/ }), {
    target: { value: "" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    routingStrategy: "round_robin",
    maxQueueLength: null,
  });
});

test("a wrong day is marked before it is sent, and one the server refuses after", async () => {
  const { sent } = renderScreen(<HelpdeskSettingsScreen view="team" editing params={support} />, {
    ...as,
    answer: ({ method }) =>
      method === "PUT"
        ? refuse(
            422,
            "VALIDATION_ERROR",
            "helpdesk.office_hours_invalid",
            "These office hours cannot be read.",
            {
              fields: { officeHours: "These office hours cannot be read." },
              fieldParams: { officeHours: { issue: "interval_backwards", at: "weekly.sun.0" } },
            },
          )
        : null,
  });
  const thursday = await screen.findByRole("textbox", { name: "Thursday" });
  fireEvent.change(thursday, { target: { value: "13:00-09:00" } });
  assert.ok((await screen.findAllByText("The end must come after the start.")).length > 0);
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  assert.equal(writes(sent).length, 0);
  fireEvent.change(thursday, { target: { value: "09:00-12:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  assert.ok(await screen.findByText("The server did not accept this."));
  assert.equal(
    screen.getByRole("textbox", { name: "Sunday" }).getAttribute("aria-invalid"),
    "true",
  );
});

test("an agent's own limit is set, and emptied to the team's", async () => {
  const { sent } = renderScreen(<HelpdeskSettingsScreen view="agents" params={support} />, as);
  const row = await screen.findByRole("row", { name: /Amir Kazemi/ });
  assert.ok(within(row).getByText("Their own"));
  assert.ok(sent.some(({ query }) => query?.departmentId === "dep_support"));
  fireEvent.click(within(row).getByRole("button", { name: "Amir Kazemi" }));
  const dialog = within(await screen.findByRole("dialog"));
  const limit = dialog.getByRole("textbox", { name: /Chats at once/ });
  assert.equal((limit as HTMLInputElement).value, "5");
  fireEvent.change(limit, { target: { value: "" } });
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.match(writes(sent)[0]!.path, /operators\/usr_amir\/chat-limit$/);
  assert.deepEqual(writes(sent)[0]!.body, { maxConcurrentChats: null });
});

test("whoever may not read the teams starts at the widgets", async () => {
  const { sent } = renderScreen(<HelpdeskSettingsScreen view="teams" />, {
    permissions: ["helpdesk_settings.*"],
  });
  assert.ok(await screen.findByRole("row", { name: /Main shop/ }));
  assert.ok(!sent.some(({ path }) => path.includes("/departments")));
  assert.equal(screen.queryByRole("link", { name: "Teams" }), null);
});

test("a widget saved again keeps what the form does not show", async () => {
  const { sent } = renderScreen(
    <HelpdeskSettingsScreen view="widgetForm" editing params={{ id: "wdg_main" }} />,
    as,
  );
  const name = await screen.findByRole("textbox", { name: /^Name/ });
  fireEvent.change(name, { target: { value: "Shop" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as { name: string; config: Config; allowedOrigins: string[] };
  assert.equal(body.name, "Shop");
  assert.deepEqual(body.allowedOrigins, ["https://shop.example", "https://www.shop.example"]);
  assert.equal(body.config.features?.readReceipts, false);
  assert.equal(body.config.texts?.fa?.title, "گفتگو با ما");
  assert.equal(body.config.preChat?.fields?.[2]?.options?.[0]?.value, "order");
  assert.equal(body.config.appearance?.position, "bottom-left");
});

test("a new secret is shown once, and nothing but saying it is kept closes it", async () => {
  renderScreen(<HelpdeskSettingsScreen view="widget" params={{ id: "wdg_main" }} />, as);
  fireEvent.click(await screen.findByRole("button", { name: /Make a new one/ }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Make it" }),
  );
  assert.ok(await screen.findByText("sample-signing-secret-shown-only-once"));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  assert.ok(screen.getByText("sample-signing-secret-shown-only-once"));
});

test("a revoked widget is read only", async () => {
  renderScreen(<HelpdeskSettingsScreen view="widget" params={{ id: "wdg_yalda" }} />, as);
  assert.ok(await screen.findByText(/can no longer be changed/));
  assert.equal(screen.queryByRole("link", { name: "Edit" }), null);
  assert.equal(screen.queryByRole("button", { name: /Make a new one/ }), null);
});

test("the list of a team's agents leads back to the teams", async () => {
  renderScreen(<HelpdeskSettingsScreen view="agents" params={{ id: "dep_support" }} />, as);
  const trail = within(await screen.findByRole("navigation", { name: "Breadcrumb" }));
  assert.equal(trail.getByRole("link").getAttribute("href"), "/engagement/helpdesk/settings");
});
