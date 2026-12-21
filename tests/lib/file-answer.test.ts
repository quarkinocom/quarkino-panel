/** An answer that is a file: what it is called, when it is one, and how it travels. */
import assert from "node:assert/strict";
import test from "node:test";

import { fileNameOf, isFileAnswer } from "../../src/lib/api/file-answer.ts";
import { forwardResponseHeaders } from "../../src/lib/api/session/forward.ts";
import { fetchTransport } from "../../src/lib/api/transport.ts";

test("a file has the name the server gave it, and never a path", () => {
  assert.equal(fileNameOf('attachment; filename="users.csv"'), "users.csv");
  assert.equal(fileNameOf("attachment; filename=users.csv"), "users.csv");
  assert.equal(
    fileNameOf("attachment; filename=\"x.pdf\"; filename*=UTF-8''%D8%B1%D8%B3%DB%8C%D8%AF.pdf"),
    "رسید.pdf",
  );
  assert.equal(
    fileNameOf("attachment; filename=\"plain.pdf\"; filename*=UTF-8''%E0%A4%A"),
    "plain.pdf",
  );
  assert.equal(fileNameOf('attachment; filename="../../etc/hosts"'), "hosts");
  assert.equal(fileNameOf(null), "download");
});

async function answered(response: Response) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => response;
  try {
    return await fetchTransport({ method: "GET", path: "/x", file: true }, "https://api.test");
  } finally {
    globalThis.fetch = real;
  }
}

test("only a 200 is the file: a refusal and a job under way are still JSON", async () => {
  const headers = { "content-disposition": 'attachment; filename="a.csv"' };
  const { body } = await answered(new Response("a,b", { headers }));
  assert.ok(isFileAnswer(body));
  assert.equal(body.name, "a.csv");
  assert.equal(await body.blob.text(), "a,b");

  const refused = await answered(Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 }));
  assert.deepEqual([refused.ok, refused.body], [false, { error: { code: "FORBIDDEN" } }]);
  const later = await answered(Response.json({ jobId: "j1" }, { status: 202 }));
  assert.deepEqual([later.ok, later.body], [true, { jobId: "j1" }]);
});

test("an uploaded page is saved and never opened on the panel's own origin", () => {
  const html = forwardResponseHeaders(
    new Headers({
      "content-type": "text/html",
      "content-disposition": 'inline; filename="a.html"',
    }),
  );
  assert.equal(html.get("content-disposition"), 'attachment; filename="a.html"');
  assert.equal(html.get("x-content-type-options"), "nosniff");
  const unnamed = forwardResponseHeaders(new Headers({ "content-type": "image/svg+xml" }));
  assert.equal(unnamed.get("content-disposition"), "attachment");
  const json = forwardResponseHeaders(new Headers({ "content-type": "application/json" }));
  assert.equal(json.get("content-disposition"), null);
});
