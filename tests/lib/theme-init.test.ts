/**
 * With nothing chosen, the panel follows the system — and the rule is
 * written twice, so this holds the two spellings to one answer.
 *
 * `themeInitScript` is text, because the content security policy allows it by
 * its hash and it has to run before anything is loaded. `prefersDark` is the
 * same rule as a function, for `ThemeProvider` and `global-error.tsx`. Nothing
 * but a test can keep a string and a function in step, so every case is run
 * through both: the script's text in a sandbox with a fake document, and the
 * function against the same fakes.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";

import {
  prefersDark,
  SYSTEM_DARK_QUERY,
  THEME_STORAGE_KEY,
  themeInitScript,
} from "../../src/context/theme-init.ts";

const THROWS = Symbol("throws");
type Stored = string | null | typeof THROWS;
type System = boolean | typeof THROWS;

function fakes(stored: Stored, system: System) {
  const localStorage = {
    getItem(key: string) {
      if (stored === THROWS) throw new Error("SecurityError");
      return key === THEME_STORAGE_KEY ? stored : null;
    },
  };
  const matchMedia = (query: string) => {
    if (system === THROWS) throw new Error("no matchMedia");
    assert.equal(query, SYSTEM_DARK_QUERY);
    return { matches: system };
  };
  return { localStorage, matchMedia };
}

/** What the script paints: runs its text against a document of one class list. */
function scriptSaysDark(stored: Stored, system: System): boolean {
  const classes = new Set<string>();
  runInNewContext(themeInitScript, {
    ...fakes(stored, system),
    document: { documentElement: { classList: { add: (name: string) => classes.add(name) } } },
  });
  return classes.has("dark");
}

function functionSaysDark(stored: Stored, system: System): boolean {
  const globals = globalThis as unknown as Record<string, unknown>;
  const saved = { localStorage: globals.localStorage, matchMedia: globals.matchMedia };
  Object.assign(globals, fakes(stored, system));
  try {
    return prefersDark();
  } finally {
    Object.assign(globals, saved);
  }
}

/** The rule, stated once more in the plainest words, as the expectation. */
function expected(stored: Stored, system: System): boolean {
  if (stored === "dark") return true;
  if (stored === "light") return false;
  return system === true;
}

const STORED: Stored[] = [null, "dark", "light", "something-else", THROWS];
const SYSTEM: System[] = [true, false, THROWS];

for (const stored of STORED) {
  for (const system of SYSTEM) {
    const label = `stored=${String(stored === THROWS ? "throws" : stored)} system=${String(
      system === THROWS ? "throws" : system ? "dark" : "light",
    )}`;
    test(`${label}: the script and the function agree`, () => {
      const want = expected(stored, system);
      assert.equal(scriptSaysDark(stored, system), want, "the inline script");
      assert.equal(functionSaysDark(stored, system), want, "prefersDark()");
    });
  }
}

test("a dark system reaches the first paint when nothing is stored", () => {
  assert.equal(scriptSaysDark(null, true), true);
  // And blocked storage is "not chosen", so the system still decides.
  assert.equal(scriptSaysDark(THROWS, true), true);
});
