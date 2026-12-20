/**
 * Registration through the panel's own route, against the fixture
 * backend.
 *
 * Quarkino has no registration endpoint, so the panel has no registration
 * action: whatever a browser posts to `/api/auth/register` is the same 404 as
 * an action that does not exist, and nothing is signed in on the way.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

import { repoRoot } from "../support/files.ts";

interface RouteAnswer {
  status: number;
  body: { error?: { code: string; status: number }; [key: string]: unknown };
  setCookie: string[];
}

const VALID = {
  firstName: "Sara",
  lastName: "Ahmadi",
  email: "sara@example.test",
  password: "a long passphrase",
};

function register(body: unknown): RouteAnswer {
  const output = execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "--disable-warning=ExperimentalWarning",
      resolve(repoRoot, "tests/support/auth-route.mts"),
      "register",
      JSON.stringify(body),
      "-",
    ],
    {
      cwd: repoRoot,
      encoding: "utf8",
      env: {
        ...process.env,
        API_FIXTURES: "1",
        API_BACKEND: "quarkino",
        API_BASE_URL: "http://fixtures.invalid",
      },
    },
  );
  return JSON.parse(output) as RouteAnswer;
}

test("the action does not exist, and nothing is signed in", () => {
  const answer = register(VALID);
  assert.equal(answer.status, 404);
  assert.equal(answer.body.error?.code, "NOT_FOUND");
  assert.deepEqual(answer.setCookie, []);
});
