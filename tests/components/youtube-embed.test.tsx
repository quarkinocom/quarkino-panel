import assert from "node:assert/strict";
import test from "node:test";

/**
 * `YouTubeEmbed` sets no third-party cookie before anybody asks it to.
 *
 * jsdom has no cookie jar for another origin, so what is held here is the
 * cause rather than the effect: until the facade is pressed there is no
 * `<iframe>` at all, and so no request that could set one. The effect — an
 * empty cookie list for YouTube's hosts — was checked in a browser.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import YouTubeEmbed from "../../src/components/ui/youtube-embed.tsx";

test("nothing is framed until play is pressed; then the privacy-enhanced player, focused", () => {
  const { container, getByRole } = renderPanel(
    <YouTubeEmbed videoId="dQw4w9WgXcQ" title="Product tour" />,
  );
  assert.equal(container.querySelectorAll("iframe").length, 0);

  const play = getByRole("button", { name: "Play Product tour" });
  // What pressing costs is the description, not the name.
  const notice = document.getElementById(play.getAttribute("aria-describedby") ?? "");
  assert.match(notice?.textContent ?? "", /Nothing loads from it until you press play/);

  fireEvent.click(play);
  const frames = container.querySelectorAll("iframe");
  assert.equal(frames.length, 1);
  const frame = frames[0]!;
  assert.equal(frame.src, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1");
  assert.equal(frame.title, "Product tour");
  // The button that held focus is gone; focus goes where the video is.
  assert.equal(document.activeElement === frame, true);
  assert.equal(container.querySelectorAll("button").length, 0);
});

test("under fa the button's name is Persian and the title is kept as given", () => {
  const { getByRole } = renderPanel(<YouTubeEmbed videoId="x" title="Product tour" />, {
    locale: "fa",
  });
  assert.ok(getByRole("button", { name: "پخش Product tour" }));
});
