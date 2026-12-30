/**
 * The instance's languages: switches that wait for one save, a save that is made
 * against what is there now, and a new default that says what it leaves out.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import {
  changesIn,
  enabledAfter,
  type Language,
  type Languages,
} from "../../src/screens/languages/languages.ts";
import { LanguagesScreen } from "../../src/screens/languages/LanguagesScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const all = { permissions: [], capabilities: ["locales:manage", "messages:manage"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

const language = (code: string, more: Partial<Language> = {}): Language => ({
  code,
  name: code,
  nativeName: code,
  direction: "ltr",
  source: "kernel",
  enabled: true,
  default: false,
  catalogueCoverage: { keys: 0, translated: 0, units: [] },
  ...more,
});
const now: Languages = {
  enabled: ["fa", "de", "en"],
  default: "fa",
  fallback: "en",
  locales: [
    language("en"),
    language("fa", { default: true }),
    language("de"),
    language("ar", { enabled: false }),
  ],
};

test("the order of the tabs is kept, what is new goes last, and the default never goes", () => {
  assert.deepEqual(enabledAfter(now, { de: false, ar: true }), ["fa", "en", "ar"]);
  assert.deepEqual(enabledAfter(now, { fa: false }), ["fa", "de", "en"]);
  // Switched and switched back is no change.
  assert.deepEqual(changesIn(now, { de: true, ar: false, fa: false }), []);
});

test("switches wait for one save, which sends them all against what is there now", async () => {
  const { sent } = renderScreen(<LanguagesScreen view="list" />, all);
  const german = await screen.findByRole("switch", { name: "German: On" });
  assert.ok(screen.getByRole<HTMLButtonElement>("button", { name: "Save languages" }).disabled);
  fireEvent.click(german);
  fireEvent.click(screen.getByRole("switch", { name: "English: On" }));
  assert.ok(screen.getByText("2 unsaved changes"));
  assert.equal(writes(sent).length, 0);

  const reads = sent.length;
  fireEvent.click(screen.getByRole("button", { name: "Save languages" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(
    await within(dialog).findByText(
      "German (de) is switched on; 720 of its messages still come in English",
    ),
  );
  assert.ok(within(dialog).getByText(/^English \(en\) is switched off/));
  assert.ok(sent.length > reads, "the languages are read again");
  fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { enabled: ["fa", "de"], default: "fa" });
  await waitFor(() => assert.equal(screen.queryByText("2 unsaved changes"), null));
});

test("the default stays on, and says why", async () => {
  renderScreen(<LanguagesScreen view="list" />, all);
  const persian = await screen.findByRole<HTMLButtonElement>("switch", { name: "Persian: On" });
  assert.ok(persian.disabled);
  assert.ok(screen.getByText(/^The default stays on/));
});

test("a new default says what it leaves without a version, and is switched on with it", async () => {
  const { sent } = renderScreen(<LanguagesScreen view="list" />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Make it the default: German" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(await within(dialog).findByText(/^118 of 342 entries have no German version/));
  assert.equal(within(dialog).getAllByText("Not counted").length, 2);
  fireEvent.click(within(dialog).getByRole("button", { name: "Make default" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { enabled: ["fa", "en", "de"], default: "de" });
});

test("how much of each unit a language has is one press away", async () => {
  renderScreen(<LanguagesScreen view="list" />, all);
  fireEvent.click(await screen.findByRole("button", { name: /German: coverage by unit$/ }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByRole("progressbar", { name: "helpdesk" }));
  assert.ok(within(dialog).getByText("720"));
});

test("an operator of one organisation is told in the server's words", async () => {
  renderScreen(<LanguagesScreen view="list" />, {
    ...all,
    answer: () => refusal(403, "FORBIDDEN", "Languages are run from the instance."),
  });
  assert.ok(await screen.findByText("Languages are run from the instance."));
});
