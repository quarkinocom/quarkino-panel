/**
 * The dependency audit's policy, held branch by branch.
 *
 * The job itself needs the registry, so the only way to prove what it does
 * with each answer is to hand the policy the answers. The report below is the
 * shape `npm audit --json` printed on 2026-09-23 for the `js-yaml` advisory
 * this issue fixed, trimmed to the fields the policy reads.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { advisoriesIn, classify, judge, MAX_EXCEPTION_DAYS } from "../../scripts/audit-policy.mjs";

const TODAY = "2026-09-23";

function report(...advisories: { id: string; name: string; severity: string }[]) {
  const vulnerabilities: Record<string, unknown> = {};
  for (const { id, name, severity } of advisories) {
    vulnerabilities[name] = {
      name,
      severity,
      fixAvailable: true,
      via: [
        {
          source: 1193727,
          name,
          title: `${name} is vulnerable`,
          url: `https://github.com/advisories/${id}`,
          severity,
          range: "<9.9.9",
        },
      ],
    };
    // A dependent: npm lists it with the vulnerable package's *name* in
    // `via`, and the advisory must not be counted twice.
    vulnerabilities[`${name}-dependent`] = { name: `${name}-dependent`, severity, via: [name] };
  }
  return { auditReportVersion: 2, vulnerabilities, metadata: {} };
}

const NONE = report();
const JS_YAML = { id: "GHSA-2883-xcg3-v3hh", name: "js-yaml", severity: "high" };

test("npm's output is a report, the registry not answering, or broken", () => {
  assert.equal(classify(NONE).kind, "report");
  for (const message of [
    "request to http://127.0.0.1:9/-/npm/v1/security/advisories/bulk failed, reason: connect ECONNREFUSED 127.0.0.1:9",
    "request to http://nonexistent.invalid/-/npm/v1/security/advisories/bulk failed, reason: getaddrinfo ENOTFOUND nonexistent.invalid",
    "503 Service Unavailable - POST https://registry.npmjs.org/-/npm/v1/security/advisories/bulk",
    "429 Too Many Requests - POST https://registry.npmjs.org/-/npm/v1/security/advisories/bulk",
  ]) {
    assert.equal(
      classify({ message, error: { summary: "", detail: "" } }).kind,
      "unreachable",
      message,
    );
  }
  // Refused on its merits, or no report for a reason that is not the network:
  // a gate that calls these an outage passes whenever it is broken.
  for (const output of [
    { message: "404 Not Found - POST https://registry.example/-/npm/v1/security/advisories/bulk" },
    {},
    null,
  ]) {
    assert.equal(classify(output).kind, "broken", JSON.stringify(output));
  }
});

test("an advisory is counted once, however many packages it reaches through", () => {
  const found = advisoriesIn(report(JS_YAML));
  assert.equal(found.length, 1);
  assert.equal(found[0]!.id, "GHSA-2883-xcg3-v3hh");
  assert.equal(found[0]!.package, "js-yaml");
});

test("a high advisory in what ships fails; moderate is reported", () => {
  const high = judge({
    production: report(JS_YAML),
    all: report(JS_YAML),
    exceptions: [],
    today: TODAY,
  });
  assert.equal(high.failures.length, 1);
  assert.match(high.failures[0]!, /^shipped · high · js-yaml/);

  const moderate = { ...JS_YAML, severity: "moderate" };
  const reported = judge({
    production: report(moderate),
    all: report(moderate),
    exceptions: [],
    today: TODAY,
  });
  assert.deepEqual(reported.failures, []);
  assert.equal(reported.reported.length, 1);
});

test("a dev-only advisory is reported and never fails, whatever its severity", () => {
  const critical = { ...JS_YAML, severity: "critical" };
  const verdict = judge({ production: NONE, all: report(critical), exceptions: [], today: TODAY });
  assert.deepEqual(verdict.failures, []);
  assert.equal(verdict.devOnly, 1);
  assert.match(verdict.reported[0]!, /^dev only · critical · js-yaml/);
});

const RECORD = {
  advisory: "GHSA-2883-xcg3-v3hh",
  package: "js-yaml",
  reason: "No fixed release yet; reachable only through a code generator.",
  expires: "2026-10-23",
};

test("a live record excuses the finding it names, and says so", () => {
  const verdict = judge({
    production: report(JS_YAML),
    all: report(JS_YAML),
    exceptions: [RECORD],
    today: TODAY,
  });
  assert.deepEqual(verdict.failures, []);
  assert.equal(verdict.excused.length, 1);
  assert.match(verdict.excused[0]!, /recorded until 2026-10-23/);
});

test("an expired, unused, over-long or incomplete record fails the job", () => {
  const run = (record: typeof RECORD, production = report(JS_YAML)) =>
    judge({ production, all: production, exceptions: [record], today: TODAY }).failures;

  assert.match(run({ ...RECORD, expires: "2026-09-22" }).join(), /expired on 2026-09-22/);
  assert.match(run(RECORD, NONE).join(), /no advisory matches it any more/);
  assert.match(
    run({ ...RECORD, expires: "2027-09-23" }).join(),
    new RegExp(`more than ${MAX_EXCEPTION_DAYS} days out`),
  );
  assert.match(run({ ...RECORD, reason: " " }).join(), /has no reason/);
  assert.match(run({ ...RECORD, expires: "soon" }).join(), /must be a date/);
  assert.match(run({ ...RECORD, advisory: "CVE-2026-1" }).join(), /needs an advisory id/);
  // And a record that failed does not excuse anything on its way out.
  assert.equal(run({ ...RECORD, expires: "2026-09-22" }).length, 2);
});

test("a record for another package does not excuse this one", () => {
  const verdict = judge({
    production: report(JS_YAML),
    all: report(JS_YAML),
    exceptions: [{ ...RECORD, package: "yaml" }],
    today: TODAY,
  });
  assert.equal(verdict.failures.length, 1);
});
