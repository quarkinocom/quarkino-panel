import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end, against fixtures and never a live backend.
 *
 * `testing` is explicit about the second half: a suite that needs a server is
 * a suite that is red for reasons that have nothing to do with the panel, and
 * both backends are alpha. `API_FIXTURES=1` makes the whole application —
 * including `/api/auth/*` — answer from `src/lib/api/fixtures/`.
 *
 * Against the **production** build rather than the dev server. Two of the
 * three defects this suite exists to catch — a hydration mismatch and an
 * infinite render loop — behave differently under React's development
 * warnings, and the build is what an operator meets.
 */
/**
 * Overridable, because `reuseExistingServer` cannot tell whose server it found.
 *
 * A fixed port plus `reuseExistingServer` means a suite run from a worktree
 * silently attaches to a `next start` already serving the *main* checkout, and
 * then reports on that checkout's code. It does not fail loudly: every entry
 * the two trees share passes, and only a page the worktree added 404s — which
 * reads as a broken component rather than as a suite pointed at the wrong
 * build. That happened here, and `workflow` expects worktrees to run in
 * parallel, so the port is a knob.
 *
 * Unset, it is 4311 exactly as before; CI passes nothing and is unaffected.
 */
const PORT = Number(process.env.E2E_PORT ?? 4311);

/**
 * The engines that are not Chromium, and a phone.
 *
 * Every project here was `Desktop Chrome` until recently, and the defects this
 * repository keeps finding are the engine-specific kind: Chromium's UA sheet
 * setting `direction: ltr` on `tel` and `date`, its scroll-on-focus
 * ignoring `scroll-padding`, a `visibility` transition that leaves
 * `focus()` failing silently, a font falling back per glyph. So Firefox,
 * WebKit and a touch phone each run **the flows**, not the sweeps:
 *
 * - signed out, `auth` and `direction`: sign-in, the guard, sign-up, and the
 *   sign-in page in Persian;
 * - signed in, the catalogue's standalone flows (a list, a form, the palette,
 *   the editor, the mask, the stepper…), the landmarks and focus clearance,
 *   the drawer, the sheet, the headers, the targets, and the reflow spec's
 *   tap and layout-shift checks.
 *
 * **Left out on purpose**: the per-entry and per-route loops (every state of
 * every entry, every entry's and every route's sideways check, and the
 * text-resizing identity, which is CDP and so Chromium's anyway), `a11y` and
 * `visual`. They are
 * Chromium's. They measure the catalogue's own geometry and axe's reading of
 * it, and three times the minutes would buy mostly identical answers. `testing`
 * records the split.
 *
 * The phone is a Pixel 7 profile, so it runs on the Chromium that is already
 * installed, with `isMobile` and `hasTouch`. That makes the coarse-pointer
 * branches run in a browser for the first time: the density
 * is ignored, and `--tap-target` and `tap-area` reach 44.
 */
const ENGINE_SIGNED_OUT = /(auth|direction)\.spec\.ts/;
const ENGINE_SIGNED_IN =
  /(catalogue|landmarks|sidebar|sheet|security-headers|route-reflow|targets)\.spec\.ts/;
const CATALOGUE_SWEEPS =
  /demonstrates every state it declares|never scrolls the page sideways|at twice the size/;

function engine(name: string, device: (typeof devices)[string]) {
  return [
    { name, use: { ...device, locale: "en" }, testMatch: ENGINE_SIGNED_OUT },
    { name: `${name}-fa`, use: { ...device, locale: "fa" }, testMatch: /direction\.spec\.ts/ },
    {
      name: `${name}-signed-in`,
      use: { ...device, locale: "en", storageState: "e2e/.auth/operator.json" },
      testMatch: ENGINE_SIGNED_IN,
      grepInvert: CATALOGUE_SWEEPS,
      dependencies: ["setup"],
      timeout: process.env.CI ? 300_000 : 120_000,
    },
  ];
}

export default defineConfig({
  testDir: "e2e",
  // A flaky E2E suite is a suite people stop reading. Nothing here waits on a
  // clock, so a retry would hide a real race rather than survive a slow one.
  retries: 0,
  fullyParallel: true,
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],

  /**
   * How long an assertion may keep re-checking, and why the screenshot one is
   * separate.
   *
   * `toHaveScreenshot` does not compare once — it takes shots until two in a
   * row are identical, and only then compares. On a quiet machine that settles
   * immediately. On a shared runner with two other browser jobs beside it, it
   * spent the whole five seconds never seeing the same frame twice, and
   * fifteen entries failed with `Timeout 5000ms exceeded` — **not** a pixel
   * difference. The same suite passed on the same commit and the same image in
   * the run before, when the jobs happened not to overlap.
   *
   * So the number that moves is the one for *reaching a steady frame*, and it
   * moves only on CI. Nothing here loosens what counts as a match:
   * `maxDiffPixelRatio` is untouched, and widening it would be turning a
   * measurement into an opinion.
   */
  expect: {
    // Playwright takes this per assertion, and `toHaveScreenshot` has no budget
    // of its own — so until recently this one number was doing two jobs, and the CI
    // value existed **only** for the screenshot suite.
    //
    // It is now a per-project option (`projects[].expect`), so the screenshot
    // budget lives on the project that needs it and this stays what everything
    // else needs. Measured before splitting them, because "everything else"
    // should be a number rather than an assumption: across a full `e2e` run
    // (217 tests) and a full `visual` sweep (101) on a machine at load 38–58,
    // the slowest assertion that is **not** a screenshot was **1,159 ms** — a
    // `toBeVisible` on the editor surface — and the slowest in the visual
    // project was 682 ms. Nothing outside `toHaveScreenshot` is within 4× of
    // this budget.
    //
    // Left where it was rather than lowered to Playwright's 5s default on CI
    // too. The measurement says 20s is more than those assertions need; it does
    // not say 5s is enough on a runner measured at 2.5× slower, and
    // lowering a budget is a change that can only produce failures that are not
    // there today. This branch exists to remove that class of failure.
    timeout: process.env.CI ? 20_000 : 5_000,
  },

  use: {
    baseURL: `http://localhost:${PORT}`,
    // Kept only for a failure: a trace per test is minutes of CI and gigabytes
    // of artefact for information nobody reads when everything passed.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  /**
   * The matrix, decided rather than defaulted.
   *
   * Four flows × two locales × two directions is sixteen runs of a suite whose
   * value is mostly in the first. `a11y-rtl` says direction is where layout
   * breaks and `i18n` says Persian is where text length breaks — neither says
   * every flow needs both. So everything runs in en/ltr, and the flows where a
   * mirrored layout actually changes the geometry run again in fa/rtl.
   *
   * Raising this is a decision somebody makes here, rather than a default
   * nobody chose.
   */
  /**
   * Six projects, and the three gate commands are **disjoint**:
   *
   *     npm run e2e          en · en-signed-in · fa
   *     npm run e2e:a11y     a11y
   *     npm run e2e:visual   visual
   *
   * `npm run e2e` used to be a bare `playwright test`, which ran all six —
   * so CI's `e2e` job re-did the whole accessibility sweep and the whole
   * visual suite, concurrently, on a runner already busy with them. The visual
   * project then failed there and passed in its own job on the same commit and
   * the same image, which is what contention looks like rather than what a
   * changed pixel looks like.
   *
   * Overlapping gates do not double the confidence. They double the cost and
   * then disagree with each other.
   */
  projects: [
    /**
     * Signed in once, for the specs that need a session.
     *
     * A sign-in inside every test is thirty seconds of a suite re-proving what
     * `auth.spec.ts` proves, and turns one broken sign-in into every test
     * failing rather than one.
     */
    { name: "setup", testMatch: /auth\.setup\.ts/ },

    /**
     * The flows that must run signed **out** — the sign-in flow itself, and
     * the guard that sends an anonymous visitor to it. Giving these a session
     * would be testing the wrong half.
     */
    {
      name: "en",
      use: { ...devices["Desktop Chrome"], locale: "en" },
      testMatch: /(auth|direction)\.spec\.ts/,
    },
    {
      name: "en-signed-in",
      use: {
        ...devices["Desktop Chrome"],
        locale: "en",
        storageState: "e2e/.auth/operator.json",
      },
      testIgnore: /(auth|direction|a11y|visual)\.spec\.ts/,
      dependencies: ["setup"],

      /**
       * Why the project that looks like the cheap one carries a budget.
       *
       * It ran on Playwright's 30s default, locally and on CI alike, and it is
       * the only project whose per-test cost grew without anybody choosing to
       * raise it. Two tests in `catalogue.spec.ts` are the reason, and neither
       * existed when the default was inherited:
       *
       *  - *never scrolls the page sideways* is one page load and then
       *    **four viewport widths × two directions** — nine waits and eight
       *    measurements against a shell that transitions its content column
       *    whenever a resize crosses `lg`;
       *  - *demonstrates every state it declares* performs a
       *    real gesture per overlay-bearing state and measures the surface
       *    wherever it portalled to, in every variant combination.
       *
       * ## Measured, and the issue's premise corrected
       *
       * The sideways test was named as the one that cannot finish, from two CI
       * pipelines that both reported it. It is not the heaviest test in the
       * project — timed here, the gesture pass is:
       *
       * | test | alone, load 34 | full run, ten workers, load 46→68 | alone, 24 burners |
       * |---|---|---|---|
       * | `Combobox` demonstrates every state | 15.0s | 21.8s | **49.6s** |
       * | `Modal` demonstrates every state | 13.9s | 18.1s | — |
       * | `PermissionMatrix` never scrolls sideways | 8.5s | 17.9s | 17.3s |
       * | `Stepper` never scrolls sideways | 5.2s | 14.6s | — |
       *
       * So the budget has to cover the project, not the test the pipelines
       * happened to name: 49.6s under a load this machine reaches routinely,
       * against a 30s default. Which entries a CI run reports is then decided
       * by which workers were unlucky — different sets from the same cause,
       * which is the signature `verification-lessons` records.
       *
       * 120s is ~2.4× the worst measured, matching the margin chosen for the
       * two sweep projects at 180s; ×2.5 for the runner gives 300s. Both stay
       * below those two deliberately, because this project's heaviest test is a
       * third of `Stepper`'s a11y sweep and a budget should not claim more than
       * it needs.
       *
       * Nothing about what counts as a pass changes: `measureSideways` is a
       * fact about the page either way, and an entry that genuinely overflows
       * still fails — it simply gets long enough to be asked. **Not a retry
       * either**: `retries: 0` above is deliberate, and a timeout is a budget
       * rather than a race.
       */
      timeout: process.env.CI ? 300_000 : 120_000,
    },

    /**
     * The matrix, decided rather than defaulted.
     *
     * Four flows × two locales × two directions is sixteen runs of a suite
     * whose value is mostly in the first. `a11y-rtl` says direction is where
     * layout breaks and `i18n` says Persian is where text length breaks —
     * neither says every flow needs both. So everything runs in en/ltr, and
     * what is genuinely direction-dependent runs again in fa/rtl.
     *
     * Raising this is a decision somebody makes here, rather than a default
     * nobody chose.
     */
    /**
     * The accessibility sweep, on its own so it can be run alone — it is the
     * long one, and it is the one somebody re-runs while fixing a component.
     */
    {
      name: "a11y",
      use: {
        ...devices["Desktop Chrome"],
        locale: "en",
        storageState: "e2e/.auth/operator.json",
      },
      testMatch: /a11y\.spec\.ts/,
      dependencies: ["setup"],
      /**
       * Longer than the default 30s, because two entries are genuinely large:
       * `PermissionMatrix` renders 200 rows and 846 checkboxes in its `long`
       * state, and axe walks that four times. Trimming the state to make the
       * gate fast would be trimming exactly the case most likely to be wrong.
       *
       * **And longer again on CI**, from a measurement rather than a guess.
       * The first pipeline that ever got as far as running this — the browser
       * jobs had been dying in `npm ci` until then — timed `PermissionMatrix`
       * and `DataTable` out at 120s. Both are around 47s here, so the shared
       * runner is roughly two and a half times slower under load.
       *
       * This is a slower machine, not a flaky test: a timeout is the one
       * failure that says nothing about the thing being tested. The number to
       * raise is the budget, and the alternative — shrinking the two entries
       * that are slow *because they are large* — is the one the paragraph
       * above already rejects.
       *
       * **Raised again for `Stepper`**, and the numbers are measured
       * rather than padded. It declares two variant axes — four treatments and
       * three reach modes — so its page is twelve grids of eight states: 96
       * live steppers, each with a marker list, a panel and two buttons, and
       * axe walks all of it four times. Measured three ways on this machine,
       * because the spread is the point: **39s** in a quiet sweep, **59s** run
       * on its own, and **114s against a budget of 120** in a sweep sharing the
       * machine with another session's dev server — which is the condition CI
       * runs in, and where `PermissionMatrix` beside it reached 120. Two
       * entries sitting on the budget under load is the budget being wrong
       * rather than the entries.
       *
       * The axes are not the thing to trim. `reach` is what all four source
       * blocks got wrong — every one of them let an operator click into a step
       * in front of a form nobody had filled in — so a reader who cannot see
       * the three modes side by side cannot see the decision.
       *
       * **Raised a third time for `Progress`**, and by then the pattern
       * is the point rather than the entry. The inline meter a list cell needs
       * is a `layout` variant of the component that already draws meters, so
       * the axis is real and the page doubled with it: 36 variant combinations
       * to 72, which is 504 live progress bars for axe to walk four times.
       *
       * Measured in full sweeps on this machine rather than alone, because
       * alone is the condition none of these ever run in:
       *
       * | test | sweep, load 78 | sweep, load 71→92 | alone |
       * |---|---|---|---|
       * | `Progress` | **144s** | timed out at 180 | 126s |
       * | `Stepper` | 108s | timed out at 180 | 102s |
       * | `PermissionMatrix` | 43s | timed out at 180 | 114s |
       *
       * Three entries on the budget rather than two, and the argument two
       * paragraphs up applies unchanged: *two entries sitting on the budget
       * under load is the budget being wrong rather than the entries.* The
       * worst case is not in the table — a timeout says only "more than 180",
       * not how much more — so the margin is taken on the largest number that
       * finished. 300s is 2.1× that 144s, between the 1.6× the paragraph above
       * chose and the 2.4× the sideways project chose; ×2.5 for the runner,
       * which is the ratio the two numbers below already stood in, gives 750s.
       *
       * The alternative is to stop rendering `layout` in the catalogue, and it
       * is refused for the reason `reach` was: stacked and inline differ in
       * where the figure sits, whether the label truncates and whether the
       * rail has a floor — a reader who cannot see them side by side cannot
       * see that decision either. What made this worth a paragraph rather than
       * a number is that **every entry that has ever pushed this budget is one
       * whose axes carry a decision**, which is a good property of the axes and
       * a bad property of a budget that has to be argued three times.
       */
      timeout: process.env.CI ? 750_000 : 300_000,
    },

    /**
     * The visual suite, separate because it is the one somebody re-runs with
     * `--update-snapshots` and should never do so by accident to another
     * project's expectations.
     */
    {
      name: "visual",
      use: {
        ...devices["Desktop Chrome"],
        locale: "en",
        storageState: "e2e/.auth/operator.json",
      },
      testMatch: /visual\.spec\.ts/,
      dependencies: ["setup"],
      // Same reason as the sweep above: five combinations per entry, on a
      // runner measured at about two and a half times slower than here — and
      // raised with it for the same entry, since a screenshot of a 96-cell page
      // has to reach a steady frame before it is compared at all.
      timeout: process.env.CI ? 450_000 : 180_000,

      /**
       * The per-assertion budget, and the only project that needs one.
       *
       * ## What a capture actually costs, and why it is not the settle loop
       *
       * The failure was read as `toHaveScreenshot` never reaching two
       * identical frames — a scroll-stitched capture still moving when the
       * budget ran out. Measured, it is not that. Eight consecutive captures of
       * `/catalog/Stepper`'s matrix in every one of the five combinations gave
       * **one distinct image in eight**, every time, with `scrollY` fixed at
       * 33,032 throughout. The frames are stable. A single one of them is
       * simply expensive:
       *
       * | the same element, same page, same node count | per capture |
       * |---|---|
       * | ltr, 36,080px document | ~470 ms |
       * | **rtl**, 36,080px document | **~2,150 ms** |
       * | either direction, siblings hidden so the document is 4,860px | ~175 ms |
       * | rtl, viewport tall enough that the element fits | ~133 ms |
       *
       * The cost is `captureBeyondViewport`, which Playwright sets whenever the
       * element does not fit the viewport (13 of the 98 entries). Chromium then
       * relays out and re-rasters the **whole document** — and the catalogue's
       * pages are tall because they render every combination: 36,080px for
       * `Stepper`, which is the tallest in the repo. Take away either half of
       * that pair and the cost collapses by an order of magnitude, which is why
       * the failure names `Stepper` and `PermissionMatrix` and nothing else.
       *
       * Right-to-left costs 4.5× what left-to-right does for the identical
       * element, which is why the two failures anybody has actually seen were
       * `desktop-light-rtl` and `desktop-dark-rtl`.
       *
       * ## The source-side fix, refused on evidence
       *
       * Nothing outside the photographed grid is *in* the photograph, so hiding
       * the other grids before capturing looks free. It is not, twice over.
       * Measured across 294 captures (98 entries × three combinations): **117
       * of them changed**, because shortening the document moves the element
       * and moves its sub-pixel rasterisation with it. And the total capture
       * time went 27.5s → 27.2s, because only 13 entries pay the
       * beyond-viewport penalty at all. A change that rewrites 40% of the
       * baselines and saves 1% of the run is not a fix.
       *
       * ## The number
       *
       * Measured three ways, the way it was done before, worst shot of the two heaviest
       * entries:
       *
       * | condition | `Stepper` | `PermissionMatrix` |
       * |---|---|---|
       * | alone, load average 29 | 2,940 ms | 2,311 ms |
       * | in a full sweep, ten workers, load 46→58 | 4,654 ms | **5,353 ms** |
       * | alone, with 24 CPU burners, load 42 | 5,758 ms | 7,933 ms |
       * | the same, load 37→54 | **10,973 ms** | 9,862 ms |
       *
       * The second row is the one that settles it: that sweep **passed**, 101 of
       * 101, with its slowest assertion 353 ms over a 5,000 ms budget. A gate
       * that passes with its worst case past the budget is a gate that fails
       * about one run in three, which is exactly what was reported.
       *
       * And it was then proved in both directions at one load rather than
       * inferred: with 24 burners running, the same two entries against the
       * committed baselines failed at `expect.timeout: 5_000` with the exact
       * message — `Timeout 5000ms exceeded`, on `Stepper desktop-light-rtl`,
       * no `actual` and no `diff` — and passed at the number below.
       *
       * 30s is ~2.7× the worst measured, and it is pinned from above rather
       * than padded: five shots run inside one test, so `expect.timeout × 5`
       * has to stay under the project's own `timeout` or a stuck assertion
       * reports as a test timeout, which is a strictly worse message. 30 × 5 =
       * 150s of 180, and that ceiling is why it is not larger. On CI, ×2.5 for
       * the runner is 45s, and 45 × 5 = 225s of 450.
       *
       * One thing the timings show that is worth not being surprised by:
       * `expect.timeout` does not bound the matcher's wall time. Assertions of
       * 8.6s were observed *passing* under a 5s budget, because the capture
       * that has already begun runs to completion and the comparison happens
       * outside the race. The budget governs whether another attempt is
       * started, so a number chosen from observed durations is conservative
       * rather than exact — which is the direction to err in.
       *
       * **Nothing here loosens what counts as a match.** `maxDiffPixelRatio`
       * is untouched in `e2e/visual.spec.ts`; widening it would turn a
       * measurement into an opinion. The cost of this number is that a
       * genuinely failing screenshot takes longer to report — and only in the
       * case where frames never stabilise, since a real pixel change breaks out
       * of the loop after the second capture and reports a diff.
       */
      expect: { timeout: process.env.CI ? 45_000 : 30_000 },
    },

    {
      name: "fa",
      use: { ...devices["Desktop Chrome"], locale: "fa" },
      testMatch: /direction\.spec\.ts/,
    },

    ...engine("firefox", devices["Desktop Firefox"]),
    ...engine("webkit", devices["Desktop Safari"]),
    ...engine("mobile", devices["Pixel 7"]),
  ],

  webServer: {
    // `npm start` and not `dev`: see above. `scripts/with-node.sh` because
    // Node 20+ is required and is not this machine's default.
    //
    // `SESSION_COOKIES_OVER_HTTP` is passed through for the engines run, which
    // sets it: WebKit keeps no `Secure` cookie on plain http, so without it
    // every signed-in WebKit test is the sign-in page. The Chromium runs
    // leave it unset and sign in through the real `__Host-` cookies.
    command: `API_FIXTURES=1 API_BACKEND=quarkino API_BASE_URL=http://fixtures.invalid SESSION_COOKIES_OVER_HTTP=${process.env.SESSION_COOKIES_OVER_HTTP ?? ""} PORT=${PORT} ./scripts/with-node.sh npm start`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
