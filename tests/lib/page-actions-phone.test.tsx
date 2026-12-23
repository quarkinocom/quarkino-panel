/** A page's heading actions: buttons on a wide screen, the main one and a `⋯` sheet on a phone. */
import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import * as React from "react";
import { act, fireEvent, screen } from "@testing-library/react";

import { MOBILE_QUERY } from "../../src/hooks/useMediaQuery.ts";
import { PageActions } from "../../src/lib/pages/actions.tsx";
import type { PageBinding } from "../../src/lib/pages/binding.ts";
import { NO_SUBJECT, PageProvider } from "../../src/lib/pages/PageProvider.tsx";
import type { PageAction, PageConfig } from "../../src/lib/pages/schema.ts";
import { setMediaQuery } from "../support/dom.ts";
import { renderScreen } from "../support/screen.tsx";

afterEach(() => setMediaQuery(MOBILE_QUERY, false));

const publish: PageAction = { id: "publish", label: "Publish", primary: true };
const duplicate: PageAction = { id: "duplicate", label: "Duplicate", to: "dialog:copy" };
const exported: PageAction = { id: "export", label: "Export" };
const archive: PageAction = { id: "archive", label: "Archive", to: "dialog:copy" };

const config = {
  id: "test",
  views: { page: { kind: "custom", title: "t", path: "/things" } },
  dialogs: { copy: { kind: "form", title: "Copy", fields: [], confirm: { label: "Copy" } } },
} as unknown as PageConfig;
const Nothing = () => null;
const binding = {
  views: { page: { kind: "custom", component: Nothing } },
  dialogs: { copy: { kind: "custom", component: Nothing } },
} as unknown as PageBinding;

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

const mount = (actions: readonly PageAction[], more: readonly PageAction[] = []) =>
  renderScreen(
    <PageProvider config={config} binding={binding} t={String} params={{}}>
      <PageActions actions={actions} more={more} subject={NO_SUBJECT} title="Things" />
    </PageProvider>,
  );

test("on a wide screen every heading action is a button, and only `more` is behind the menu", () => {
  mount([publish, duplicate, exported], [archive]);
  for (const name of ["Publish", "Duplicate", "Export"]) {
    assert.ok(screen.getByRole("button", { name }), `${name} is not a button`);
  }
  assert.ok(screen.queryByRole("button", { name: "Archive" }) === null);
  assert.ok(screen.getByRole("button", { name: "Actions for Things" }));
});

test("on a phone only the main action stays, and the rest open as a sheet named for the page", async () => {
  setMediaQuery(MOBILE_QUERY, true);
  const view = mount([publish, duplicate, exported], [archive]);
  assert.ok(screen.getByRole("button", { name: "Publish" }));
  assert.ok(screen.queryByRole("button", { name: "Duplicate" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Export" }) === null);

  fireEvent.click(screen.getByRole("button", { name: "Actions for Things" }));
  await settle();
  const sheet = view.layerRoot.querySelector('[role="dialog"]');
  assert.ok(sheet, "the menu opened nothing");
  assert.equal(
    document.getElementById(sheet.getAttribute("aria-labelledby")!)?.textContent,
    "Things",
  );
  const words = [...sheet.querySelectorAll("button")].map((node) => node.textContent);
  for (const name of ["Duplicate", "Export", "Archive"]) {
    assert.ok(words.includes(name), `${name} is not in the sheet`);
  }
  assert.ok(!words.includes("Publish"), "the main action is in the sheet as well");
});

test("on a phone a heading with only its main action draws no menu", () => {
  setMediaQuery(MOBILE_QUERY, true);
  mount([publish]);
  assert.ok(screen.getByRole("button", { name: "Publish" }));
  assert.ok(screen.queryByRole("button", { name: "Actions for Things" }) === null);
});

test("a heading with nothing to offer draws nothing", () => {
  setMediaQuery(MOBILE_QUERY, true);
  const view = mount([]);
  assert.equal(view.container.querySelectorAll("button").length, 0);
});

test("on a phone a main action that only reads the page again stays, drawn quiet", () => {
  setMediaQuery(MOBILE_QUERY, true);
  const read = { id: "read", method: "GET", path: "/things" } as unknown as PageAction["operation"];
  mount([{ id: "reload", label: "Reload", primary: true, operation: read }]);
  const button = screen.getByRole("button", { name: "Reload" });
  assert.doesNotMatch(button.className, /bg-primary\b/);
});
