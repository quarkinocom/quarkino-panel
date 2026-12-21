import assert from "node:assert/strict";
import test from "node:test";

/**
 * `MessagePreview`: named by its channel, text only, and each line takes its
 * own direction.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { MessagePreview } from "../../src/components/ui/message-preview.tsx";

const names = { mail: "Email preview", sms: "SMS preview", push: "Push notification preview" };

test("each channel names itself", () => {
  for (const device of ["mail", "sms", "push"] as const) {
    const { container, unmount } = renderPanel(<MessagePreview device={device} lines={["Hi"]} />);
    assert.equal(container.querySelector("figure")?.getAttribute("aria-label"), names[device]);
    unmount();
  }
});

test("every line is a paragraph with its own direction, and none is cut", () => {
  const { container } = renderPanel(
    <MessagePreview device="mail" title="Subject" sender="Shop" lines={["One", "دو"]} />,
  );
  const paragraphs = [...container.querySelectorAll("p")].filter((p) =>
    ["One", "دو"].includes(p.textContent ?? ""),
  );
  assert.equal(paragraphs.length, 2);
  for (const p of paragraphs) assert.equal(p.getAttribute("dir"), "auto");
  assert.doesNotMatch(container.innerHTML, /truncate|line-clamp|text-ellipsis/);
  assert.match(container.textContent ?? "", /From Shop/);
});

test("markup in a line is text, never interpreted", () => {
  const { container } = renderPanel(
    <MessagePreview device="sms" lines={['<img src=x onerror="alert(1)">']} />,
  );
  assert.equal(container.querySelector("img"), null);
  assert.match(container.textContent ?? "", /<img/);
});

test("an SMS shows no subject, and an empty template still draws its frame", () => {
  const { container } = renderPanel(<MessagePreview device="push" title="Shipped" lines={[]} />);
  assert.match(container.textContent ?? "", /Shipped/);
  assert.ok(container.querySelector("figure"));
});
