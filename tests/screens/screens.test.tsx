/**
 * Every converted screen, held to the four things its files promise each other:
 * the binding answers for the whole config, the words exist in both languages,
 * each view has a route, and the menu leads to it.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import type { PageBinding } from "../../src/lib/pages/binding.ts";
import { bindingProblems } from "../../src/lib/pages/check.ts";
import type { PageConfig } from "../../src/lib/pages/schema.ts";
import { answerShell } from "../../src/lib/api/fixtures/shell.ts";
import { getNavigation } from "../../src/lib/api/generated/quarkino-operations.ts";
import { repoRoot } from "../support/files.ts";
import { messages } from "../support/render.tsx";

const SCREENS = readdirSync(join(repoRoot, "src/screens"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  // Drawn by hand: its page is whatever tiles the server sends, so it has no
  // config to hold to anything. `dashboard.test.tsx` has its promises.
  .filter((name) => name !== "dashboard");

const at = (tree: unknown, key: string): unknown =>
  key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tree);

/** Every string in the config that is a key: they all start one of these ways. */
function keysIn(node: unknown, found = new Set<string>()): Set<string> {
  if (typeof node === "string") {
    if (/^(title$|views\.|dialogs\.)/.test(node)) found.add(node);
  } else if (node && typeof node === "object") {
    Object.values(node).forEach((value) => keysIn(value, found));
  }
  return found;
}

interface NavigationBody {
  groups: { items: { key: string; path: string }[] }[];
}
const menu = answerShell({ method: "GET", path: getNavigation.path }, "en")!.body as NavigationBody;
const pathOf = (key: string) =>
  menu.groups.flatMap((group) => group.items).find((item) => item.key === key)?.path;

test("there are screens to check", () => {
  assert.ok(SCREENS.includes("currencies") && SCREENS.includes("my-account"));
});

for (const id of SCREENS) {
  const load = async () => ({
    config: ((await import(`../../src/screens/${id}/config.ts`)) as { config: PageConfig }).config,
    binding: ((await import(`../../src/screens/${id}/binding.ts`)) as { binding: PageBinding })
      .binding,
  });

  test(`${id}: the binding answers for everything the config draws`, async () => {
    const { config, binding } = await load();
    assert.deepEqual(bindingProblems(config, binding), []);
  });

  test(`${id}: every word is there in both languages`, async () => {
    const { config } = await load();
    const keys = [...keysIn({ ...config, id: undefined, nav: undefined })];
    assert.ok(keys.length > 0);
    for (const locale of ["en", "fa"] as const) {
      const words = at(messages[locale], `screens.${id}`);
      const missing = keys.filter((key) => typeof at(words, key) !== "string");
      assert.deepEqual(missing, [], locale);
    }
  });

  test(`${id}: every view has a route, and the menu leads to the first`, async () => {
    const { config } = await load();
    for (const view of Object.values(config.views)) {
      const paths = [view.path, ...(view.kind === "form" && view.editPath ? [view.editPath] : [])];
      for (const path of paths) {
        const file = join(repoRoot, "src/app/(admin)", path, "page.tsx");
        assert.ok(existsSync(file), `${path} has no page.tsx`);
      }
    }
    if (config.nav) assert.equal(Object.values(config.views)[0]!.path, pathOf(config.nav));
  });
}

test("a binding that fell behind its config is named, column by column", async () => {
  const { config } = await import("../../src/screens/currencies/config.ts");
  const { binding } = await import("../../src/screens/currencies/binding.ts");
  const list = binding.views.list as unknown as { columns: Record<string, unknown> };
  const columns = Object.fromEntries(Object.entries(list.columns).filter(([id]) => id !== "c"));
  const problems = bindingProblems(config, {
    ...binding,
    views: {
      ...binding.views,
      list: { ...list, columns: { ...columns, gone: { value: () => null } } } as never,
    },
    dialogs: {},
    actions: { nothing: {} },
  });
  assert.ok(problems.includes("views.list.columns.c is not bound"));
  assert.ok(problems.includes("views.list.columns.gone is not drawn"));
  assert.ok(problems.includes("dialogs.rate is not bound"));
  assert.ok(problems.includes("actions.nothing is not drawn"));
});

test("a form that changes something says what it sends, with a record to read or without", async () => {
  const { config } = await import("../../src/screens/my-account/config.ts");
  const { binding } = await import("../../src/screens/my-account/binding.ts");
  const { request, ...rest } = binding.views.password as { request?: unknown };
  const problems = (password: object) =>
    bindingProblems(config, {
      ...binding,
      views: { ...binding.views, password: password as never },
    });
  assert.deepEqual(problems({ ...rest, request }), []);
  assert.deepEqual(problems({ ...rest, edit: {} }), []);
  assert.deepEqual(problems(rest), ["views.password has nothing to send"]);
});
