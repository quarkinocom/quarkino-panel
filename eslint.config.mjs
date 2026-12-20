import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated from the OpenAPI specs. Linting a file nobody writes reports
    // problems nobody can fix — the fix is to change the spec.
    "src/lib/api/generated/**",
    // A worktree of this repository, inside this repository. Git ignores it
    // through `.git/info/exclude`; eslint keeps its own list and does not read
    // git's, so a branch checked out beside this one gets linted as if it were
    // part of it.
    ".claude/worktrees/**",
  ]),
  {
    /**
     * A relative reading comes from `RelativeTime`, not from the formatter.
     *
     * `formatRelativeTime` defaults its `now` to `Date.now()` **evaluated
     * during render**, so every hand-written copy of the four lines around it
     * is a hydration mismatch on the server and a reading that never advances
     * in the browser. Three components had written those four lines —
     * `AuditTimeline`, `NotificationCentre` and `DashboardGrid` — and two of
     * them were logging *"Hydration failed"* on every run of the visual gate
     * before anybody looked.
     *
     * `RelativeTime` exists to stop the fourth, and the enumeration that found
     * the three was a grep somebody had to remember to run. This is that grep,
     * at lint time. `formatRelativeUnit` is deliberately not restricted: it
     * takes a count and a unit and touches no clock, which is the escape for a
     * server that already sent the distance.
     */
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/relative-time.tsx", "src/lib/format.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/format",
              importNames: ["formatRelativeTime"],
              message:
                "Render <RelativeTime value={…} /> instead — it reads the distance from the shared clock, so the server and the browser agree and the reading advances while the panel is open. For a distance the server already sent, formatRelativeUnit takes a count and a unit.",
            },
          ],
        },
      ],
    },
  },
  {
    /**
     * Nothing logs to a visitor's console but a warning or an error.
     *
     * A `console.log` in a component ships in the bundle and prints on every
     * render in production — the demo's select logged each choice it was
     * handed, and nothing said so. `warn` and `error` are how this panel
     * reports a missed tour anchor or a refused config, which is a message for
     * the developer who opened the console on purpose.
     */
    files: ["src/**/*.{ts,tsx}"],
    rules: { "no-console": ["error", { allow: ["warn", "error"] }] },
  },
  {
    /**
     * E2E specs are not React.
     *
     * Playwright's fixture API is `async ({ page }, use) => …`, and the React
     * plugin reads that `use` as the `use` hook — reporting that a hook is
     * called outside a component in a file that renders nothing. The rule is
     * right about React and wrong about this directory.
     */
    files: ["e2e/**/*.ts"],
    rules: { "react-hooks/rules-of-hooks": "off" },
  },
]);

export default eslintConfig;
