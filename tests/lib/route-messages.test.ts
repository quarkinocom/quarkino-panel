/**
 * The split between the messages every page carries and the ones a route hands
 * over itself, and the scanner that keeps each page's list honest.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { routeScopedNamespaces } from "../../src/i18n/config.ts";
import { mergeMessages, pickMessages, shellMessages } from "../../src/i18n/messages.ts";
import { repoRoot } from "../support/files.ts";
import * as scanner from "../../scripts/check-route-messages.mjs";

const catalogue = {
  common: { save: "Save" },
  screens: { orders: { title: "Orders" }, coupons: { title: "Coupons" } },
};

test("the shell's messages leave the route-scoped namespaces out", () => {
  const shell = shellMessages(catalogue);
  assert.deepEqual(Object.keys(shell), ["common"]);
  assert.ok(routeScopedNamespaces.every((name) => !(name in shell)));
});

test("a route picks only the paths it names, at their place in the tree", () => {
  assert.deepEqual(pickMessages(catalogue, ["screens.orders"]), {
    screens: { orders: { title: "Orders" } },
  });
  assert.deepEqual(pickMessages(catalogue, ["screens.nothing"]), {});
});

test("a route's messages are laid over the shell's without losing either", () => {
  const merged = mergeMessages(
    { common: { save: "Save" }, screens: { orders: { title: "Orders" } } },
    { screens: { coupons: { title: "Coupons" } } },
  );
  assert.deepEqual(merged, {
    common: { save: "Save" },
    screens: { orders: { title: "Orders" }, coupons: { title: "Coupons" } },
  });
});

test("the scanner finds what a page's screen reads, and reads the page's list", () => {
  const page = join(repoRoot, "src/app/(admin)/commerce/orders/page.tsx");
  const reached = scanner.reachedNamespaces(page, repoRoot);
  assert.ok(reached.includes("screens.orders"));
  assert.deepEqual(scanner.declaredNamespaces(readFileSync(page, "utf8")), reached);
  assert.equal(scanner.declaredNamespaces("export default () => null;"), null);
});

test("the scanner fails a page that hands over fewer namespaces than its screen reads", () => {
  const root = mkdtempSync(join(tmpdir(), "route-messages-"));
  try {
    const write = (path: string, text: string) => {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), text);
    };
    write("src/i18n/config.ts", 'export const routeScopedNamespaces = ["screens"] as const;\n');
    write(
      "src/screens/a/AScreen.tsx",
      'export function AScreen() { useTranslations("screens.a"); useTranslations("screens.b"); }\n',
    );
    write(
      "src/app/a/page.tsx",
      'import { AScreen } from "@/screens/a/AScreen";\n' +
        'export default () => <RouteMessages namespaces={["screens.a"]}><AScreen /></RouteMessages>;\n',
    );
    const run = () =>
      execFileSync(
        process.execPath,
        [join(repoRoot, "scripts/check-route-messages.mjs"), "--root", root],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      );
    assert.throws(run, (error: { status?: number; stderr?: string }) => {
      assert.equal(error.status, 1);
      assert.match(error.stderr ?? "", /reads screens\.b but does not name it/);
      return true;
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
