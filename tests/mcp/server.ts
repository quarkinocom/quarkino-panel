/**
 * Speaking to the catalogue server the way a client speaks to it.
 *
 * Shared by the protocol suite and the query table beside it, because the two
 * ask different questions of the same process and neither should own the
 * plumbing. The server is **spawned** rather than imported: `.mcp.json`
 * launches it as plain `node` with no loader, and importing its handlers would
 * prove them while skipping the only thing a client depends on.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { join } from "node:path";

export interface Response {
  id?: number;
  result?: { content?: Array<{ text: string }>; isError?: boolean; [key: string]: unknown };
  error?: { code: number; message: string };
}

/**
 * Sends a batch of requests, closes stdin, and collects the replies by id.
 * Batching is deliberate: one spawn per test would be a stopwatch, and the
 * server is stateless between calls apart from its index cache.
 */
export function converse(requests: object[], options: { root?: string } = {}): Promise<Response[]> {
  const root = options.root ?? process.cwd();
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [join(root, "scripts/catalog-mcp.mjs")], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) return reject(new Error(`server exited ${code}: ${err}`));
      resolve(
        out
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line) as Response),
      );
    });
    for (const request of requests) child.stdin.write(`${JSON.stringify(request)}\n`);
    child.stdin.end();
  });
}

export const HANDSHAKE = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "t", version: "0" },
  },
};

export const INITIALIZED = { jsonrpc: "2.0", method: "notifications/initialized" };

export const call = (id: number, name: string, args: Record<string, unknown> = {}) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: { name, arguments: args },
});

export function textOf(replies: Response[], id: number): string {
  const reply = replies.find((candidate) => candidate.id === id);
  assert.ok(reply, `no reply for id ${id}`);
  assert.ok(reply.result, `id ${id} answered with an error: ${JSON.stringify(reply.error)}`);
  return reply.result.content?.[0]?.text ?? "";
}

/** The component names in one `catalog_search` answer, in the order it gave them. */
export function namesIn(text: string): string[] {
  return [...text.matchAll(/^- \*\*(\w+)\*\*/gm)].map((match) => match[1]);
}
