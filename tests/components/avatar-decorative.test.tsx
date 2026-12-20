import assert from "node:assert/strict";
import test from "node:test";

import { screen } from "@testing-library/react";
import * as React from "react";

import { Avatar } from "../../src/components/ui/avatar.tsx";
import { RecordIdentity } from "../../src/components/ui/record-identity.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * An avatar beside its own name says the name once.
 *
 * `Avatar` uses `name` as the image's alternative text and as the initials'
 * accessible name, which is right on its own and a duplicate next to the name
 * written out — `image-redundant-alt` on `/orders`, and the same duplicate in
 * the initials branch on `/users`, which that rule does not look at.
 */

const NAME = "Ada Lovelace";
const PHOTO = "/images/user/user-01.jpg";

/** Every name the tree announces for the avatar's own parts. */
function imageNames(container: HTMLElement): string[] {
  return screen
    .queryAllByRole("img", { hidden: false })
    .filter((node) => container.contains(node))
    .map((node) => node.getAttribute("aria-label") ?? node.getAttribute("alt") ?? "");
}

test("a standalone Avatar announces its name, from the photo and from the initials", () => {
  for (const src of [PHOTO, null]) {
    const { container, unmount } = renderPanel(<Avatar name={NAME} src={src} />);
    assert.deepEqual(imageNames(container), [NAME], `src=${src}`);
    unmount();
  }
});

test("inside RecordIdentity the avatar says nothing, and the name is read once", () => {
  for (const src of [PHOTO, null]) {
    const { container, unmount } = renderPanel(
      <RecordIdentity media={<Avatar name={NAME} src={src} />} primary={NAME} />,
    );
    assert.deepEqual(imageNames(container), [], `src=${src}`);
    // The photo is still drawn — it is decoration, not removed.
    if (src) assert.equal(container.querySelector("img")?.getAttribute("alt"), "");
    // And the initials are drawn, and hidden, rather than named.
    else assert.equal(container.querySelector("[aria-hidden=true]")?.textContent, "AL");
    assert.equal(screen.getAllByText(NAME).length, 1);
    unmount();
  }
});

test("the presence dot still speaks, standalone, inside RecordIdentity, and when decorative", () => {
  const dot = { status: "online", statusLabel: "Online" } as const;
  for (const node of [
    <Avatar key="a" name={NAME} {...dot} />,
    <Avatar key="b" name={NAME} {...dot} decorative />,
    <RecordIdentity key="c" media={<Avatar name={NAME} {...dot} />} primary={NAME} />,
  ]) {
    const { container, unmount } = renderPanel(node);
    assert.ok(imageNames(container).includes("Online"), "the status is announced");
    unmount();
  }
});

test("decorative={false} inside RecordIdentity is the way out, for media naming something else", () => {
  const { container } = renderPanel(
    <RecordIdentity
      media={<Avatar name="Grace Hopper" src={null} decorative={false} />}
      primary="Compiler review"
    />,
  );
  assert.deepEqual(imageNames(container), ["Grace Hopper"]);
});

test("spans all the way down, so the pair is valid inside a table cell's span", () => {
  const { container } = renderPanel(
    <span>
      <RecordIdentity
        media={<Avatar name={NAME} src={PHOTO} status="busy" statusLabel="Busy" />}
        primary={NAME}
        secondary="ada@example.test"
      />
    </span>,
  );
  assert.equal(container.querySelectorAll("span div, span p").length, 0);
});
