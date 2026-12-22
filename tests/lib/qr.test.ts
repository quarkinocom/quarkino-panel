/**
 * The QR encoder, held to an independent one.
 *
 * The fingerprints below are of uqr 0.1.3's output (level M, no border, the
 * mask named), taken when this encoder was written: a wrong encoder still
 * draws something that looks like a QR code, and only agreement with another
 * implementation says a phone will read it. The cases reach one block, several
 * interleaved blocks of two lengths, the version information (7 and up), the
 * 16-bit length of version 10, and Persian text as UTF-8.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { encodeQr, QR_MAX_VERSION } from "../../src/lib/qr.ts";

const fingerprint = (grid: boolean[][]) =>
  createHash("sha256")
    .update(grid.map((row) => row.map((dark) => (dark ? 1 : 0)).join("")).join("\n"))
    .digest("hex");

const SETUP =
  "otpauth://totp/Quarkino:op@example.test?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Quarkino&algorithm=SHA1&digits=6&period=30";

const CASES = [
  {
    text: "hello, world",
    mask: 0,
    size: 21,
    sha256: "34c438e8f5d8fdf71cdbc432a85366417a1bb6e91f54eb3c60b6acae8529f0db",
  },
  {
    text: SETUP,
    mask: 3,
    size: 49,
    sha256: "3c2d7c230cc48e44ea1fabc8016d902ab9734338f941466fe61787f0abdbc421",
  },
  {
    text: "سلام دنیا — یک پیوند",
    mask: 5,
    size: 29,
    sha256: "557452fd656e6ef1def7c9eff32515f312b9a7c03d8129bc9120b9553110ca38",
  },
  {
    text: "v".repeat(213),
    mask: 6,
    size: 57,
    sha256: "ce21f281eb220326379f456d4bf5d228b52ff3655404f09350d55a6d20eb58bc",
  },
];

for (const { text, mask, size, sha256 } of CASES) {
  test(`${text.length} characters under mask ${mask} match the independent encoder`, () => {
    const grid = encodeQr(text, mask);
    assert.ok(grid !== null);
    assert.equal(grid.length, size);
    assert.equal(fingerprint(grid), sha256);
  });
}

test("the smallest version that holds the text is chosen", () => {
  assert.equal(encodeQr("a")?.length, 21);
  assert.equal(encodeQr(SETUP)?.length, 49);
});

test("a value too long for version 10 gives nothing rather than a code a phone cannot read", () => {
  assert.equal(QR_MAX_VERSION, 10);
  assert.ok(encodeQr("v".repeat(213)) !== null);
  assert.ok(encodeQr("v".repeat(214)) === null);
});

test("every code has its three finder patterns, whichever mask scans best", () => {
  const grid = encodeQr(SETUP)!;
  const n = grid.length;
  for (const [x, y] of [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ]) {
    // The outer ring is dark, the ring inside it light, the centre dark.
    assert.ok(grid[y]![x]! && grid[y + 6]![x + 6]!);
    assert.ok(!grid[y + 1]![x + 1]!);
    assert.ok(grid[y + 3]![x + 3]!);
  }
});

test("the mask chosen by itself is one of the eight, so the fingerprints cover it", () => {
  const chosen = fingerprint(encodeQr(SETUP)!);
  const fixed = Array.from({ length: 8 }, (_, mask) => fingerprint(encodeQr(SETUP, mask)!));
  assert.ok(fixed.includes(chosen));
});
