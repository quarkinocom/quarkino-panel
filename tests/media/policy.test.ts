/**
 * The upload policy, enforced before a byte leaves the browser.
 *
 * `security-review` sets the frame: enforce client-side **for feedback**, and
 * still handle the server's rejection — a client-side check is a courtesy,
 * never a control. So what matters here is that the courtesy is accurate. A
 * check that refuses a file the server would have accepted is worse than no
 * check, because the operator has no way to argue with it.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { checkCount, checkFile, kindOf, uploadPolicyOf } from "../../src/lib/media/policy.ts";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";

const field = (config: Record<string, unknown>): FieldMetadata => ({
  key: "media",
  type: "IMAGE",
  label: "Media",
  required: false,
  config,
});

const file = (name: string, type: string, size: number) => ({ name, type, size });

test("an absent policy permits everything", () => {
  // A field the server has not constrained is not a field to refuse files on.
  // Refusing because a key was missing breaks a form the backend considers
  // fine, and the operator cannot see why.
  assert.deepEqual(uploadPolicyOf(field({})), {
    minFiles: undefined,
    maxFiles: undefined,
    minBytes: undefined,
    maxBytes: undefined,
    kindMaxBytes: undefined,
    allowedMimeTypes: undefined,
    allowedExtensions: undefined,
    allowedKinds: undefined,
  });
  assert.equal(checkFile(file("a.png", "image/png", 9_000_000), {}, "en"), null);
});

test("the four kinds are named the way the server names them", () => {
  assert.equal(kindOf("image/png"), "IMAGE");
  assert.equal(kindOf("video/mp4"), "VIDEO");
  assert.equal(kindOf("application/pdf"), "RAW");
  // SVG is its own kind, not an image — it is a script container, and the
  // policy is allowed to permit it.
  assert.equal(kindOf("image/svg+xml"), "SVG");
});

test("a per-kind ceiling beats the general one", () => {
  // A policy that allows 200 MB of video and 2 MB of image says so with both.
  // Applying the smaller to everything refuses the video it just permitted.
  // 2 MiB and 200 MiB — the units a server configures a limit in.
  const policy = uploadPolicyOf(
    field({ maxBytes: 2 * 1024 * 1024, kindMaxBytes: { VIDEO: 200 * 1024 * 1024 } }),
  );
  assert.equal(checkFile(file("clip.mp4", "video/mp4", 50_000_000), policy, "en"), null);
  assert.deepEqual(checkFile(file("big.png", "image/png", 3_000_000), policy, "en"), {
    key: "file-too-large",
    values: { size: "2 MB" },
  });
  // The issue carries the size already written, and a message never rewrites
  // a string, so a Persian screen has to be handed Persian here.
  assert.deepEqual(checkFile(file("big.png", "image/png", 3_000_000), policy, "fa"), {
    key: "file-too-large",
    values: { size: "۲ مگابایت" },
  });
});

test("a wildcard mime pattern is how a policy says any image", () => {
  const policy = uploadPolicyOf(field({ allowedMimeTypes: ["image/*", "application/pdf"] }));
  assert.equal(checkFile(file("a.png", "image/png", 10), policy, "en"), null);
  assert.equal(checkFile(file("a.pdf", "application/pdf", 10), policy, "en"), null);
  assert.equal(checkFile(file("a.mp4", "video/mp4", 10), policy, "en")?.key, "file-type");
});

test("extensions are compared without their dot and without their case", () => {
  const policy = uploadPolicyOf(field({ allowedExtensions: [".PNG", "jpg"] }));
  assert.equal(checkFile(file("a.png", "image/png", 10), policy, "en"), null);
  assert.equal(checkFile(file("a.JPG", "image/jpeg", 10), policy, "en"), null);
  assert.equal(checkFile(file("a.gif", "image/gif", 10), policy, "en")?.key, "file-extension");
});

test("a kind the policy does not allow is refused before anything else", () => {
  const policy = uploadPolicyOf(field({ allowedKinds: ["IMAGE"] }));
  assert.equal(checkFile(file("a.svg", "image/svg+xml", 10), policy, "en")?.key, "file-kind");
  assert.equal(checkFile(file("a.png", "image/png", 10), policy, "en"), null);
});

test("the count is checked against what is already there", () => {
  const policy = uploadPolicyOf(field({ maxFiles: 3 }));
  assert.equal(checkCount(1, 2, policy), null);
  assert.deepEqual(checkCount(2, 2, policy), { key: "file-too-many", values: { max: 3 } });
});

test("a policy the server sent wrong does not refuse every file", () => {
  // `config` is open, so anything can be in it.
  const policy = uploadPolicyOf(field({ maxBytes: "lots", allowedMimeTypes: "image/png" }));
  assert.equal(policy.maxBytes, undefined);
  assert.equal(policy.allowedMimeTypes, undefined);
  assert.equal(checkFile(file("a.png", "image/png", 10_000_000), policy, "en"), null);
});
