/**
 * Whose address the backend is told.
 *
 * It counts failed sign-ins and blocks by address, so one address for every
 * operator is one lock for all of them, and an address a browser could choose
 * is no lock at all.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";

import { callerAddress, forwardData } from "../../src/lib/api/session/forward.ts";
import type { BackendConfig } from "../../src/lib/api/session/backend.ts";
import { QUARKINO_ENDPOINTS } from "../../src/lib/api/session/quarkino-endpoints.ts";
import { repoRoot } from "../support/files.ts";

const from = (list?: string) => new Headers(list === undefined ? {} : { "x-forwarded-for": list });
const told = (trustedProxies: number | undefined, list?: string) =>
  callerAddress({ trustedProxies }, from(list))["x-forwarded-for"];

test("with no proxy named, no address is believed and none is sent", () => {
  assert.equal(told(undefined, "203.0.113.7"), undefined);
  assert.equal(told(0, "203.0.113.7"), undefined);
});

test("the address is the one our own proxy wrote, not one the browser claims", () => {
  assert.equal(told(1, "203.0.113.7"), "203.0.113.7");
  assert.equal(told(1, "10.0.0.1, 203.0.113.7"), "203.0.113.7");
  assert.equal(told(2, "10.0.0.1, 203.0.113.7, 198.51.100.4"), "203.0.113.7");
  assert.equal(told(1, "2001:db8::7"), "2001:db8::7");
});

test("a list too short, or an entry that is no address, sends nothing", () => {
  assert.equal(told(1), undefined);
  assert.equal(told(2, "203.0.113.7"), undefined);
  assert.equal(told(1, "unknown"), undefined);
  assert.equal(told(1, "203.0.113.7, "), undefined);
});

test("a data call carries the operator's address, and only the one", async () => {
  const config: BackendConfig = {
    ...QUARKINO_ENDPOINTS,
    baseUrl: "https://api.quarkino.test",
    trustedProxies: 1,
  };
  let sent: Headers | undefined;
  await forwardData(
    {
      method: "GET",
      segments: ["admin", "users"],
      search: "",
      headers: from("10.0.0.1, 203.0.113.7"),
      body: null,
      ownOrigin: "https://panel.test",
      held: { access: "token" },
    },
    config,
    async (_url, init) => {
      sent = new Headers(init?.headers);
      return new Response("{}", { headers: { "content-type": "application/json" } });
    },
  );
  assert.equal(sent?.get("x-forwarded-for"), "203.0.113.7");
});

test("a sign-in reaches the backend with the operator's address", async () => {
  const heard: IncomingHttpHeaders[] = [];
  const backend = createServer((request, response) => {
    heard.push(request.headers);
    response.writeHead(401, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "" } }));
  });
  backend.listen(0, "127.0.0.1");
  await once(backend, "listening");
  const { port } = backend.address() as AddressInfo;
  try {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      API_BACKEND: "quarkino",
      API_BASE_URL: `http://127.0.0.1:${port}`,
      TRUSTED_PROXY_HOPS: "1",
      AUTH_ROUTE_FORWARDED_FOR: "10.0.0.1, 203.0.113.7",
    };
    delete env.API_FIXTURES;
    const child = spawn(
      process.execPath,
      [
        "--conditions=react-server",
        "--import",
        "tsx",
        resolve(repoRoot, "tests/support/auth-route.mts"),
        "login",
        JSON.stringify({ email: "operator@example.test", password: "wrong" }),
      ],
      { cwd: repoRoot, env, stdio: "ignore" },
    );
    const [code] = (await once(child, "exit")) as [number | null];
    assert.equal(code, 0);
    assert.deepEqual(
      heard.map((headers) => headers["x-forwarded-for"]),
      ["203.0.113.7"],
    );
  } finally {
    backend.close();
  }
});
