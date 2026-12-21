import assert from "node:assert/strict";
import test from "node:test";

/**
 * The panel's own fixtures in front of the generic ones: the shell's two reads
 * are answered in the page's language, and everything else is passed on.
 */
import { extendFixtures } from "../../src/config/backend.ts";
import { getNavigation } from "../../src/lib/api/generated/quarkino-operations.ts";
import type { Transport } from "../../src/lib/api/transport.ts";

test("the browser's fixtures answer the menu in the page's language, and pass the rest on", async () => {
  const passed: string[] = [];
  const base: Transport = async (spec) => {
    passed.push(spec.path);
    return { ok: true, status: 200, body: {} };
  };
  const transport = extendFixtures!(base);
  const before = document.documentElement.lang;
  try {
    document.documentElement.lang = "fa";
    const menu = await transport({ method: "GET", path: getNavigation.path }, "");
    const { groups } = menu.body as { groups: { label: string }[] };
    assert.match(groups[0]!.label, /\p{Script=Arabic}/u);
    assert.deepEqual(passed, []);

    await transport({ method: "GET", path: "/admin/no-such-page" }, "");
    assert.deepEqual(passed, ["/admin/no-such-page"]);
  } finally {
    document.documentElement.lang = before;
  }
});
