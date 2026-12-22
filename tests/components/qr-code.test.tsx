/** What `QrCode` promises: a named picture with a quiet zone, and a fallback past its limit. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";

import { QrCode } from "../../src/components/ui/qr-code.tsx";
import { renderPanel } from "../support/render.tsx";

const SECRET = "otpauth://totp/Panel:op@example.test?secret=JBSWY3DPEHPK3PXP";

test("it is one picture, named by its label and never by its value", () => {
  const view = renderPanel(<QrCode value={SECRET} label="Scan with your app" />);
  const picture = screen.getByRole("img", { name: "Scan with your app" });
  assert.equal(picture.tagName.toLowerCase(), "svg");
  assert.ok(!view.container.innerHTML.includes("JBSWY3DPEHPK3PXP"), "the value is in the markup");
  assert.ok(!view.container.innerHTML.includes("otpauth"), "the value is in the markup");
});

test("it keeps four modules of quiet zone around the code", () => {
  renderPanel(<QrCode value="hello, world" label="Code" />);
  const picture = screen.getByRole("img", { name: "Code" });
  // Version 1 is 21 modules; the scanner needs 4 light ones on every side.
  assert.equal(picture.getAttribute("viewBox"), "0 0 29 29");
  const path = picture.querySelector("path")!.getAttribute("d")!;
  assert.ok(path.startsWith("M4 4h7"), "the first finder pattern does not start inside the margin");
});

test("a value too long for a code draws the fallback and no picture", () => {
  renderPanel(
    <QrCode value={"x".repeat(300)} label="Code" fallback={<p>Shown as text instead.</p>} />,
  );
  assert.ok(screen.queryByRole("img") === null);
  assert.ok(screen.getByText("Shown as text instead.", { exact: true }));
});

test("without a fallback a value too long draws nothing", () => {
  const view = renderPanel(<QrCode value={"x".repeat(300)} label="Code" />);
  assert.ok(view.container.querySelector("svg") === null);
});
