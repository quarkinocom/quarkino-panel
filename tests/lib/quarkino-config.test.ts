/** The backend's public configuration, read as the panel's branding. */
import assert from "node:assert/strict";
import test from "node:test";

import { quarkinoBranding } from "../../src/lib/api/adapters/quarkino-config.ts";
import { parseBranding } from "../../src/lib/branding/validate.ts";

const read = (branding: Record<string, unknown>) => parseBranding(quarkinoBranding({ branding }));

test("an instance's own name, logo and colour are the panel's", () => {
  assert.deepEqual(
    read({
      siteTitle: "Example",
      logo: "https://api.example.test/media/logo.png",
      favicon: "https://api.example.test/media/icon.png",
      primaryColor: "#0D9488",
      secondaryColor: "#64748b",
      fontFamily: "Inter",
      defaultLocale: "en",
      textDirection: "ltr",
    }),
    {
      name: "Example",
      logoUrl: "https://api.example.test/media/logo.png",
      faviconUrl: "https://api.example.test/media/icon.png",
      palette: { primary: "#0d9488" },
    },
  );
});

test("an instance nobody has branded leaves the panel as it ships", () => {
  assert.deepEqual(
    read({
      siteTitle: "",
      logo: null,
      favicon: null,
      primaryColor: "#0f172a",
      fontFamily: "Inter",
    }),
    {},
  );
});

test("a translated value is still not trusted", () => {
  assert.deepEqual(read({ logo: "javascript:alert(1)", primaryColor: "red;}body{" }), {});
});

test("an endpoint that already speaks the panel's shape passes through", () => {
  assert.deepEqual(parseBranding(quarkinoBranding({ name: "Example" })), { name: "Example" });
});
