import assert from "node:assert/strict";
import test from "node:test";

import { act, screen } from "@testing-library/react";
import * as React from "react";

import { RouteError } from "../../src/components/common/RouteError.tsx";
import { installWindowReporting, setErrorReporter } from "../../src/lib/errors/client.ts";
import type { ErrorReport } from "../../src/lib/errors/report.ts";
import { renderPanel } from "../support/render.tsx";

/**
 * A client error reaches the reporter once, carrying the reference the
 * operator is shown and nothing a reporter could leak.
 *
 * Rendered under `StrictMode`, which runs every effect twice in development, and
 * with the window listener installed too, because one throw reaching two
 * listeners is how "once" fails in a real browser.
 */

function collect() {
  const reports: ErrorReport[] = [];
  const restore = setErrorReporter({ report: (report) => void reports.push(report) });
  return { reports, restore };
}

test("a client error caught by the route boundary is reported once, with the reference shown", async () => {
  const { reports, restore } = collect();
  const unlisten = installWindowReporting(window);
  document.cookie = "session=secret-cookie";
  window.history.pushState({}, "", "/users?token=secret-query#row-4");
  try {
    const error = new Error(
      "request to https://api.example.test/v1/users?token=secret-query failed",
    );
    renderPanel(
      <React.StrictMode>
        <RouteError error={error} retry={() => {}} />
      </React.StrictMode>,
    );
    // The same object reaching `window` as well — React and the dev overlay
    // both surface a caught error there.
    await act(async () => {
      window.dispatchEvent(new window.ErrorEvent("error", { error, message: error.message }));
    });

    assert.equal(reports.length, 1, "reported once");
    const [report] = reports;
    assert.equal(report!.kind, "route");
    assert.equal(report!.path, "/users");
    assert.match(report!.id, /^c-[0-9a-f]{8}$/);
    assert.equal(report!.digest, undefined);
    // The operator quotes what the reporter received.
    assert.ok(screen.getByText(report!.id));
    const payload = JSON.stringify(report);
    assert.doesNotMatch(payload, /secret-cookie|secret-query|token=|#row-4/);
  } finally {
    unlisten();
    restore();
    window.history.pushState({}, "", "/");
  }
});

test("a server error keeps Next's digest as its reference, and the server reports it", () => {
  const { reports, restore } = collect();
  try {
    const error = Object.assign(new Error("An error occurred in the Server Components render."), {
      digest: "2718281828",
    });
    renderPanel(<RouteError error={error} retry={() => {}} />);
    assert.ok(screen.getByText("2718281828"));
    // `onRequestError` sent it, with the real message; the browser only has
    // Next's stand-in, so it sends nothing.
    assert.deepEqual(reports, []);
  } finally {
    restore();
  }
});

test("errors outside React and unawaited rejections reach the reporter too", async () => {
  const { reports, restore } = collect();
  const unlisten = installWindowReporting(window);
  try {
    await act(async () => {
      window.dispatchEvent(
        new window.ErrorEvent("error", { error: new TypeError("in a handler") }),
      );
      const rejection = Object.assign(new window.Event("unhandledrejection"), {
        reason: new Error("nobody awaited this"),
      });
      window.dispatchEvent(rejection);
      // A cross-origin script's error has no error object, only the message.
      window.dispatchEvent(new window.ErrorEvent("error", { message: "Script error." }));
    });
    assert.deepEqual(
      reports.map((report) => [report.kind, report.message]),
      [
        ["window", "in a handler"],
        ["rejection", "nobody awaited this"],
        ["window", "Script error."],
      ],
    );
  } finally {
    unlisten();
    restore();
  }
});

test("a reporter that throws does not take the error page down with it", () => {
  const restore = setErrorReporter({
    report: () => {
      throw new Error("tracker down");
    },
  });
  try {
    renderPanel(<RouteError error={new Error("boom")} retry={() => {}} />);
    assert.ok(screen.getByRole("button"));
  } finally {
    restore();
  }
});
