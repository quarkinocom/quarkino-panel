/**
 * The sign-in puzzle, held against the platform's own SHA-256 and against the
 * rule the backend checks with: leading zero bits of `sha256(prefix:nonce)`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import { provesWork, sha256Hex, solveProof } from "../../src/lib/api/session/proof-of-work.ts";

const digest = (text: string) => createHash("sha256").update(text).digest("hex");

test("the hash is SHA-256, at every length around a block boundary", () => {
  for (let length = 0; length <= 200; length++) {
    const text = "x".repeat(length);
    assert.equal(sha256Hex(text), digest(text), `length ${length}`);
  }
  assert.equal(sha256Hex("ایمیل"), digest("ایمیل"));
});

test("a solution satisfies the backend's check, computed without this module", async () => {
  // Prefixes the length of a real one (a signed payload), on both sides of a block.
  for (const length of [20, 63, 64, 250]) {
    const challenge = { prefix: `p${"a".repeat(length)}`, difficulty: 12 };
    const nonce = await solveProof(challenge);
    assert.ok(nonce);
    const bits = BigInt(`0x${digest(`${challenge.prefix}:${nonce}`)}`);
    assert.ok(
      bits < BigInt(2) ** BigInt(256 - challenge.difficulty),
      "not enough leading zero bits",
    );
    assert.equal(provesWork(challenge, nonce), true);
  }
});

test("a wrong nonce does not pass, and an empty one never does", () => {
  assert.equal(provesWork({ prefix: "p", difficulty: 24 }, "0"), false);
  assert.equal(provesWork({ prefix: "p", difficulty: 0 }, ""), false);
});

test("a difficulty nobody should wait for is not attempted", async () => {
  for (const difficulty of [25, 256, -1, 1.5, NaN]) {
    assert.equal(await solveProof({ prefix: "p", difficulty }), null);
  }
});

test("leaving stops the work", async () => {
  const gone = new AbortController();
  const solving = solveProof({ prefix: "p", difficulty: 24 }, gone.signal);
  gone.abort();
  await assert.rejects(solving, { name: "AbortError" });
});
