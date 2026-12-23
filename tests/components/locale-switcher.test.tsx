import assert from "node:assert/strict";
import test from "node:test";

/**
 * A language switch that fails leaves the screen as it was, and says so.
 *
 * Measured offline on the production build before this: the header's switcher
 * handed the rejection to the route boundary, so the operator's screen became
 * "This page could not be loaded"; the palette's was an unhandled rejection
 * and nothing on screen at all.
 */
import * as React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";

import { renderPanel } from "../support/render.tsx";
import LocaleSwitcher from "../../src/components/common/LocaleSwitcher.tsx";
import { setLocale } from "../../src/i18n/actions.ts";
import { setErrorReporter } from "../../src/lib/errors/client.ts";
import type { ErrorReport } from "../../src/lib/errors/report.ts";

/**
 * The App Router `useRouter()` reads; only `refresh` is ever called. Typed as
 * the real instance, so a member Next adds fails typecheck here rather than
 * leaving the fake quietly incomplete.
 */
function fakeRouter() {
  const refreshed: number[] = [];
  const noop = () => {};
  const router: AppRouterInstance = {
    refresh: () => void refreshed.push(1),
    push: noop,
    replace: noop,
    back: noop,
    forward: noop,
    prefetch: noop,
    bfcacheId: "test",
  };
  return { refreshed, router };
}

const settle = async () => {
  for (let hop = 0; hop < 3; hop++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
};

function withOnline(online: boolean) {
  const original = Object.getOwnPropertyDescriptor(Navigator.prototype, "onLine");
  Object.defineProperty(navigator, "onLine", { value: online, configurable: true });
  return () => {
    Reflect.deleteProperty(navigator as object, "onLine");
    if (original) Object.defineProperty(Navigator.prototype, "onLine", original);
  };
}

async function switchToPersian(online: boolean) {
  const reports: ErrorReport[] = [];
  const rejections: unknown[] = [];
  const onRejection = (reason: unknown) => rejections.push(reason);
  process.on("unhandledRejection", onRejection);
  const restoreReporter = setErrorReporter({ report: (report) => void reports.push(report) });
  const restoreOnline = withOnline(online);
  const { router, refreshed } = fakeRouter();

  try {
    const view = renderPanel(
      <AppRouterContext.Provider value={router}>
        <p>The screen the operator was on</p>
        <LocaleSwitcher />
      </AppRouterContext.Provider>,
    );
    // The button names the language it switches to, and one press switches.
    const trigger = screen.getByRole("button", { name: "فارسی" });
    assert.equal(trigger.textContent, "فا");
    fireEvent.click(trigger);
    await settle();
    return { view, reports, rejections, refreshed };
  } finally {
    restoreOnline();
    restoreReporter();
    process.off("unhandledRejection", onRejection);
  }
}

test("the premise: outside a request, the real setLocale rejects", async () => {
  // Every test below stands on this. If Next ever stops throwing here, they
  // would pass without a failure having happened, so the premise is asserted
  // rather than assumed.
  await assert.rejects(setLocale("fa"), /outside a request scope/);
});

test("a failed switch leaves the screen as it was, says so, and is usable again", async () => {
  const { view, reports, rejections, refreshed } = await switchToPersian(true);

  // 1: the page is still there, in the old language, and a toast says why.
  assert.ok(screen.getByText("The screen the operator was on"));
  assert.ok(screen.getByText("The language was not changed"));
  assert.equal(refreshed.length, 0, "a failed switch must not refresh into anything");
  // 2: not stuck pending.
  const trigger = screen.getByRole("button", { name: "فارسی" });
  assert.equal((trigger as HTMLButtonElement).disabled, false);
  // 3: nothing escaped.
  assert.deepEqual(rejections, []);
  // Reported once, as the action it was.
  assert.deepEqual(
    reports.map((report) => report.kind),
    ["action"],
  );
  view.unmount();
});

test("offline, the switch still fails politely, and nothing is reported", async () => {
  const { view, reports, rejections } = await switchToPersian(false);
  assert.ok(screen.getByText("The language was not changed"));
  assert.deepEqual(rejections, []);
  // The operator's own network is nothing a fork's tracker can act on.
  assert.deepEqual(reports, []);
  view.unmount();
});
