import assert from "node:assert/strict";
import test from "node:test";

import {
  YOUTUBE_EMBED_ORIGIN,
  youTubeEmbedSrc,
} from "../../src/components/ui/youtube-embed-src.ts";
import { securityConfig } from "../../src/config/security.ts";

test("the player comes from the privacy-enhanced host, and one press plays", () => {
  const src = new URL(youTubeEmbedSrc("dQw4w9WgXcQ"));
  assert.equal(src.origin, "https://www.youtube-nocookie.com");
  assert.equal(src.pathname, "/embed/dQw4w9WgXcQ");
  assert.equal(src.searchParams.get("autoplay"), "1");
});

test("an id is data: it cannot reach another path or add a parameter", () => {
  const src = new URL(youTubeEmbedSrc("../../watch?v=1&mute=0"));
  assert.equal(src.origin, YOUTUBE_EMBED_ORIGIN);
  assert.equal(src.pathname, "/embed/..%2F..%2Fwatch%3Fv%3D1%26mute%3D0");
  assert.deepEqual([...src.searchParams.keys()], ["autoplay"]);
});

test("the policy frames the host the component loads, and not the cookie-setting one", () => {
  assert.ok(securityConfig.frameSrc.includes(YOUTUBE_EMBED_ORIGIN));
  assert.ok(!securityConfig.frameSrc.includes("https://www.youtube.com"));
});
