/**
 * What an error report may carry, held without a browser.
 *
 * The reporter is the fork's, and it will send whatever it is handed. So the
 * allowlist is the protection, and each thing it refuses is a case here: the
 * query string in the path, a token in a URL inside the message or the stack,
 * and anything shaped like a JSON web token.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { buildReport, deliver, digestOf, pathOnly, scrub } from "../../src/lib/errors/report.ts";
import { errorReporter } from "../../src/config/error-reporting.ts";

test("the path is a pathname and nothing after it", () => {
  assert.equal(pathOnly("/users?token=abc#row-4"), "/users");
  assert.equal(pathOnly("/catalog/Avatar"), "/catalog/Avatar");
  assert.equal(pathOnly("/api/backend/users?page=2"), "/api/backend/users");
});

test("a URL's query and fragment leave the message and the stack; its path stays", () => {
  assert.equal(
    scrub("request to https://api.example.test/v1/users?token=s3cret&q=ada failed"),
    "request to https://api.example.test/v1/users failed",
  );
  assert.equal(
    scrub("at load (http://localhost:4210/_next/static/chunks/app.js?dpl=abc:12:5)"),
    "at load (http://localhost:4210/_next/static/chunks/app.js)",
  );
  assert.equal(
    scrub("GET /api/backend/users?email=ada@example.test 500"),
    "GET /api/backend/users 500",
  );
  assert.equal(
    scrub("wss://live.example.test/logs?ticket=t0k3n closed"),
    "wss://live.example.test/logs closed",
  );
  assert.equal(
    scrub("Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl rejected"),
    "Bearer [token] rejected",
  );
  // A message with no URL in it is left alone, question mark included.
  assert.equal(scrub("Why is this undefined?"), "Why is this undefined?");
});

test("a report is built field by field, and nothing else from the error comes with it", () => {
  const error = Object.assign(new TypeError("fetch /api/x?secret=1 failed"), {
    digest: "4040404",
    cookie: "session=abc",
    headers: { authorization: "Bearer abc" },
  });
  const report = buildReport(error, {
    kind: "server",
    id: "4040404",
    digest: digestOf(error),
    path: "/users?secret=1",
    method: "GET",
    route: "/(admin)/users/page",
    routeType: "render",
    now: new Date("2026-09-23T12:00:00Z"),
  });
  assert.deepEqual(Object.keys(report).sort(), [
    "at",
    "digest",
    "id",
    "kind",
    "message",
    "method",
    "name",
    "path",
    "route",
    "routeType",
    "stack",
    "version",
  ]);
  assert.equal(report.path, "/users");
  assert.equal(report.message, "fetch /api/x failed");
  assert.equal(report.name, "TypeError");
  assert.doesNotMatch(JSON.stringify(report), /secret|session|authorization/);
});

test("a thrown string, undefined or a plain object still makes a report", () => {
  for (const thrown of ["plain words", undefined, { reason: "x" }]) {
    const report = buildReport(thrown, { kind: "rejection", id: "c-1", path: "/" });
    assert.equal(report.kind, "rejection");
    assert.equal(typeof report.message, "string");
  }
});

test("a reporter that throws or rejects does not take the caller with it", async () => {
  const report = buildReport(new Error("x"), { kind: "route", id: "c-1", path: "/" });
  await deliver(
    {
      report: () => {
        throw new Error("tracker down");
      },
    },
    report,
  );
  await deliver({ report: () => Promise.reject(new Error("tracker down")) }, report);
});

test("the base's reporter sends nothing anywhere, and prints only in development", () => {
  // The seam's default is a decision too: a fork that has not chosen a
  // destination must not leak reports to one, and a developer in the base
  // should still see them. Printing in production would put the report in the
  // browser console of every operator, which is a destination nobody chose.
  const report = buildReport(new Error("boom"), {
    kind: "window",
    id: "c-0000000a",
    path: "/users",
  });
  const printed: unknown[][] = [];
  const info = console.info;
  const env = process.env.NODE_ENV;
  console.info = (...args: unknown[]) => void printed.push(args);
  try {
    for (const mode of ["production", "test"]) {
      Reflect.set(process.env, "NODE_ENV", mode);
      errorReporter.report(report);
    }
    assert.equal(printed.length, 0);

    Reflect.set(process.env, "NODE_ENV", "development");
    errorReporter.report(report);
    assert.equal(printed.length, 1);
    assert.equal(printed[0]![1], report);
  } finally {
    console.info = info;
    Reflect.set(process.env, "NODE_ENV", env);
  }
});
