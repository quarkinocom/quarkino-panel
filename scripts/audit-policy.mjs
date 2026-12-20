/**
 * What `npm audit` is allowed to say before the pipeline goes red.
 *
 * Pure: two audit reports, the recorded exceptions and today's date go in, a
 * verdict comes out. `scripts/audit.mjs` does the talking to the registry;
 * this decides, so every branch of the policy is a test rather than a
 * pipeline somebody has to wait for.
 *
 * The policy, which `security-review` states in prose:
 *
 * - **What ships fails at high.** A high or critical advisory reachable from a
 *   production dependency (`npm audit --omit=dev`) fails the job unless it is
 *   recorded. Moderate and low are reported and do not fail.
 * - **What does not ship is reported, never fails.** A dev-only advisory is
 *   printed with its severity. It reaches a developer's machine and the CI
 *   runner, not an operator, and a gate that blocks a merge over a
 *   code generator's transitive dependency with no fix is one that gets
 *   switched off.
 * - **A finding with no fix is recorded, not silenced** — in
 *   `audit-exceptions.json`, on `a11y-suppressions`' terms: the advisory, the
 *   package, a written reason and an expiry. An expired record fails, a record
 *   no advisory matches fails, and an expiry more than `MAX_EXCEPTION_DAYS`
 *   out fails, so a record is a decision somebody re-takes rather than a
 *   switch nobody remembers flipping.
 */

export const FAILING_SEVERITIES = ["high", "critical"];

/** How far ahead an exception may run before somebody has to look again. */
export const MAX_EXCEPTION_DAYS = 90;

/**
 * Whether npm's output is an audit report, the registry not answering, or
 * something else — and the last is not the same as the second.
 *
 * `npm audit --json` prints a report with `vulnerabilities` when the registry
 * answers. When it does not, it prints `{ message }` and nothing else: a
 * refused or timed-out connection says *"request to … failed, reason: …"*,
 * and a registry that answers with an error says the status first
 * (*"503 Service Unavailable - POST …"*). Measured with a refused port, an
 * unresolvable host and a server answering 501.
 *
 * An outage is the one case the job may fail *without blocking a merge*: it
 * reports on the network, not on the code. A 4xx other than 429 is the
 * registry refusing the request on its merits, and a missing report for any
 * other reason is a broken audit — both fail hard, because a gate that treats
 * every error as an outage is a gate that passes whenever it is broken.
 */
export function classify(output) {
  if (output && typeof output === "object" && output.vulnerabilities) return { kind: "report" };
  const message = String(output?.message ?? "");
  if (/^request to .* failed/.test(message) || /^(5\d\d|429)\b/.test(message)) {
    return { kind: "unreachable", message };
  }
  return { kind: "broken", message: message || "npm audit printed no report and no message" };
}

/** Every advisory a report names, once each, keyed by its GHSA id. */
export function advisoriesIn(report) {
  const found = new Map();
  for (const entry of Object.values(report.vulnerabilities ?? {})) {
    for (const via of entry.via ?? []) {
      // A string `via` is a package that depends on a vulnerable one; the
      // advisory itself is listed under that package, as an object.
      if (typeof via !== "object") continue;
      const id = String(via.url ?? via.source)
        .split("/")
        .pop();
      if (found.has(id)) continue;
      found.set(id, {
        id,
        package: via.name,
        severity: via.severity,
        title: via.title,
        url: via.url,
        range: via.range,
        fixAvailable: Boolean(entry.fixAvailable),
      });
    }
  }
  return [...found.values()];
}

function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/**
 * The verdict.
 *
 * @param {object} input
 * @param {object} input.production `npm audit --omit=dev --json`
 * @param {object} input.all `npm audit --json`
 * @param {{ advisory: string, package: string, reason: string, expires: string }[]} input.exceptions
 * @param {string} input.today `YYYY-MM-DD`
 */
export function judge({ production, all, exceptions, today }) {
  const failures = [];
  const excused = [];
  const reported = [];

  const shipped = advisoriesIn(production);
  const shippedIds = new Set(shipped.map((advisory) => advisory.id));
  const devOnly = advisoriesIn(all).filter((advisory) => !shippedIds.has(advisory.id));
  const everyId = new Set([...shippedIds, ...devOnly.map((advisory) => advisory.id)]);

  const live = [];
  for (const record of exceptions) {
    const name = `${record.advisory ?? "?"} (${record.package ?? "?"})`;
    if (!/^GHSA-[\w-]+$/.test(record.advisory ?? "") || !record.package) {
      failures.push(`exception ${name}: needs an advisory id (GHSA-…) and a package`);
      continue;
    }
    if (!String(record.reason ?? "").trim()) {
      failures.push(`exception ${name}: has no reason`);
      continue;
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(record.expires ?? "") ||
      Number.isNaN(Date.parse(record.expires))
    ) {
      failures.push(`exception ${name}: expires must be a date, YYYY-MM-DD`);
      continue;
    }
    if (record.expires < today) {
      failures.push(`exception ${name}: expired on ${record.expires} — fix it, or decide again`);
      continue;
    }
    if (daysBetween(today, record.expires) > MAX_EXCEPTION_DAYS) {
      failures.push(
        `exception ${name}: expires ${record.expires}, more than ${MAX_EXCEPTION_DAYS} days out`,
      );
      continue;
    }
    if (!everyId.has(record.advisory)) {
      failures.push(`exception ${name}: no advisory matches it any more — delete the record`);
      continue;
    }
    live.push(record);
  }

  const recorded = (advisory) =>
    live.find((record) => record.advisory === advisory.id && record.package === advisory.package);

  for (const advisory of shipped) {
    const line = describe(advisory);
    if (!FAILING_SEVERITIES.includes(advisory.severity)) {
      reported.push(`shipped · ${line}`);
      continue;
    }
    const record = recorded(advisory);
    if (record)
      excused.push(`shipped · ${line}\n      recorded until ${record.expires}: ${record.reason}`);
    else failures.push(`shipped · ${line}`);
  }
  for (const advisory of devOnly) {
    const record = recorded(advisory);
    reported.push(
      `dev only · ${describe(advisory)}` +
        (record ? `\n      recorded until ${record.expires}: ${record.reason}` : ""),
    );
  }

  return { failures, excused, reported, shipped: shipped.length, devOnly: devOnly.length };
}

function describe(advisory) {
  return (
    `${advisory.severity} · ${advisory.package} ${advisory.range ?? ""} · ${advisory.title}` +
    ` · ${advisory.url ?? advisory.id}` +
    (advisory.fixAvailable ? " · a fix is available" : " · no fix yet")
  );
}
