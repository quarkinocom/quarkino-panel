import { test as base, expect, type ConsoleMessage, type Page } from "@playwright/test";

/**
 * The origin the suite serves from, and the one place its port is written.
 *
 * `playwright.config.ts` reads the same variable for `baseURL`; a helper that
 * needs an absolute URL — `addCookies` takes one — must not restate the number.
 */
export const BASE_URL = `http://localhost:${Number(process.env.E2E_PORT ?? 4311)}`;

/**
 * The console assertion, applied to every test rather than remembered per test.
 *
 * This is the reason the suite exists. This repo has shipped a **green build
 * containing an infinite render loop**, and a hydration mismatch that no gate
 * saw — both of them things the browser says out loud and nothing else does.
 * An assertion somebody has to remember to add is an assertion that is missing
 * from the test where it mattered.
 *
 * React's hydration warnings arrive as `console.error` in production too, so
 * this catches them without a development build.
 */

/** Noise that is not the application's, and would make the check unusable. */
const IGNORED = [
  /**
   * Chromium narrating an HTTP status is not the application logging an error.
   *
   * Every test that deliberately provokes a failure — a wrong password, a
   * refused action — produces one of these, and whitelisting it per test would
   * mean the check is off in exactly the tests that exercise the failure paths.
   * A genuinely missing asset is a failed *request*, which is a different
   * check and a different signal.
   */
  /^Failed to load resource/,
  // Next's dev-only overlay chatter, in case someone points this at `dev`.
  /\[Fast Refresh\]/,
];

/**
 * A prefetch the next navigation cancelled, as WebKit words it.
 *
 * Next prefetches every link in view as `?_rsc=` requests. When the test
 * navigates away, the old page's fetches are cancelled, and WebKit rejects
 * each one with "Fetch API cannot load … due to access control checks" as an
 * uncaught error, where Chromium and Firefox stay quiet. Measured on the
 * sidebar test: 31 of these, one per link on `/catalog`, and nothing else. The
 * pattern is held to the same origin and to `_rsc`, so a real cross-origin
 * refusal, which uses the same words, still fails the test.
 */
const CANCELLED_PREFETCH =
  /^Fetch API cannot load https?: ?\/\/?(localhost|127\.0\.0\.1):\d+\/\S*[?&]_rsc=\S* due to access control checks\.?$/;

/**
 * What React's production errors actually mean.
 *
 * A production build minifies them, so the suite that catches a hydration
 * mismatch reports `Minified React error #418` and a URL. That is a link to
 * follow rather than an answer, and the whole value of this check is that it
 * names the defect at the moment it happens. Proved by introducing a mismatch
 * on purpose: #418 is what came back.
 */
const REACT_ERRORS: Record<string, string> = {
  "418": "hydration mismatch — the server and the browser rendered different text",
  "423": "hydration failed — the tree was thrown away and re-rendered on the client",
  "425": "hydration mismatch — the server and the browser rendered different HTML",
  "185":
    "an infinite render loop — a state update inside render, or an effect that sets what it reads",
};

/**
 * A content security policy violation, recognised by the browser's own words
 * and by the event this suite raises for it.
 */
const CSP_VIOLATION = /Refused to|violates the following Content Security Policy|\[csp\]/;

/**
 * What the violation listener says when the refused element came from no
 * script file.
 *
 * The page's own scripts all have a URL: Next's chunks, and the inline ones in
 * the document. A violation with an empty `sourceFile` was caused by code
 * evaluated into the page from outside it. In WebKit that is Playwright's own
 * failure screenshot, which writes a caret-hiding `<style>` and meets the
 * page's policy, as Chromium's does not. CI's engines job reported it on eight
 * tests, each of which had already failed for another reason, under a message
 * pointing at `nonce.tsx`. It cost an investigation to learn that nothing in
 * the panel had written anything.
 */
const FROM_OUTSIDE = "from an evaluated script";

function explain(text: string): string {
  if (CSP_VIOLATION.test(text) && text.includes(FROM_OUTSIDE)) {
    return `${text}\n  → the refused element came from a script evaluated into the page, not from one of its own. In WebKit that is Playwright's failure screenshot: it writes a <style> to hide the caret, and WebKit holds it to the page's policy where Chromium does not. It only ever follows a failure, so read this test's other error first`;
  }
  if (CSP_VIOLATION.test(text)) {
    return `${text}\n  → the content security policy refused this. Either something writes a <style> or <script> without the nonce (see src/lib/security/nonce.tsx), or it loads from a source the policy does not admit (src/lib/security/policy.ts, src/config/security.ts)`;
  }
  const code = text.match(/Minified React error #(\d+)/)?.[1];
  const meaning = code ? REACT_ERRORS[code] : undefined;
  return meaning ? `${text}\n  → ${meaning}` : text;
}

/**
 * Everything this suite watches a page for, attached to a page.
 *
 * Extracted from the fixture below rather than written twice, because the
 * accessibility sweep now replaces its page between combinations and a
 * replacement page with no console listener is a page whose errors nobody
 * reads. One implementation, two callers: the fixture attaches it to the page
 * Playwright hands the test, and `a11y.spec.ts` attaches it to every page it
 * opens afterwards — into the **same** array, so the fixture's assertion below
 * still covers all four.
 */
export async function watchPage(page: Page, errors: string[]) {
  /**
   * Nothing leaves this origin.
   *
   * `testing` says tests reach no real network, and until this was here one
   * did: `YouTubeEmbed` rendered a genuine YouTube iframe, so `page.goto`
   * waited on a third party and the test timed out after two minutes — a
   * failure that reads as "the component is broken" and is nothing of the
   * kind. Since an earlier issue it frames nothing until play is pressed; the guard stays
   * for whatever frames something next.
   *
   * Aborted, so a component that starts talking to somewhere new shows up
   * as a blocked request rather than as a slow suite. The paragraph that
   * used to sit here said the environment "cannot reach" a third party, and
   * that was an assumption rather than a measurement: it can, and the one
   * request this handler was letting through arrived — see the frame
   * navigation below.
   */
  await page.route(
    // A predicate, so only off-origin requests are intercepted at all.
    // Routing `**/*` put every chunk of every page through the handler and
    // deadlocked the renderer — a catalogue entry took two minutes and the
    // failure said "target page has been closed", which is a sentence about
    // Playwright rather than about anything under test.
    (url) => url.hostname !== "localhost" && url.hostname !== "127.0.0.1",
    (route) => {
      /**
       * A *frame navigation* is answered, not aborted and not let through.
       *
       * Aborting one leaves the frame pending in a way that wedges the page:
       * `page.evaluate` never returns and the test dies at its timeout saying
       * "target page has been closed", which is a sentence about Playwright
       * rather than about anything under test. That is why this line used to
       * read `route.continue()` — and `continue()` on the one frame it affects,
       * `YouTubeEmbed`'s, means the sweep loads **youtube.com for real**, which
       * is the thing `testing` says no test here does.
       *
       * It went unnoticed because it was losing a race it usually lost: on a
       * cold connection the frame never got as far as running YouTube's
       * scripts before the test ended. An earlier issue loads each entry four times
       * instead of once, the connection is warm by the second, and the frame
       * started throwing `writeEmbed is not defined` and "A network error
       * occurred" — fifty `pageerror` lines in one test, from somebody else's
       * page. The gate was always depending on a third party's uptime; it was
       * only now that it noticed.
       *
       * An empty document rather than an abort, because a *completed*
       * navigation is what stops the frame hanging. The element keeps its box,
       * its aspect ratio and its position — which is all the component
       * contributes — and the visual suite hides iframes anyway.
       */
      if (route.request().isNavigationRequest()) {
        return route.fulfill({ status: 200, contentType: "text/html", body: "" });
      }
      return route.abort("blockedbyclient");
    },
  );

  const record = (message: ConsoleMessage) => {
    if (message.type() !== "error" && message.type() !== "warning") return;
    const text = message.text();
    if (IGNORED.some((pattern) => pattern.test(text))) return;
    // Warnings are recorded but only hydration ones fail: React says
    // "Hydration failed" and "did not match" at warning level, and those two
    // are the ones that mean the server and the browser disagree.
    if (message.type() === "warning" && !/hydrat|did not match/i.test(text)) return;
    errors.push(explain(`[${message.type()}] ${text}`));
  };

  /**
   * Every CSP violation, from the event rather than from the console's wording.
   *
   * Chromium does log a violation as a console error, so the listener above
   * already fails on one — but that is Chromium's choice of words on one
   * browser, and criterion 4 of an earlier issue is that the gate fails on a violation,
   * not on a sentence. `securitypolicyviolation` is the platform's own signal
   * and carries the directive and what was blocked, which the console line
   * does not always name.
   */
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(
        `[csp] ${event.effectiveDirective} refused ${event.blockedURI || "inline"}` +
          (event.sample ? ` — ${event.sample}` : "") +
          // The same words as `FROM_OUTSIDE`, which this page script cannot import.
          (event.sourceFile ? ` from ${event.sourceFile}` : " from an evaluated script"),
      );
    });
  });

  page.on("console", record);
  // An uncaught exception never reaches `console`, and is the loudest
  // possible failure.
  page.on("pageerror", (error) => {
    // Rejoined: Playwright splits WebKit's text at its first colon, so the
    // name arrives as "Fetch API cannot load http" and the message as
    // "/localhost:4311/…".
    if (CANCELLED_PREFETCH.test(`${error.name}: ${error.message}`)) return;
    errors.push(explain(`[pageerror] ${error.message}`));
  });
}

export const test = base.extend<{ consoleErrors: string[] }>({
  /**
   * A navigation is done when the page has hydrated, not when it has loaded.
   *
   * Playwright's actionability checks see the server's HTML — a button that is
   * visible, enabled and still has no handler. A click in that window is lost,
   * and pipeline 7744 lost one: `theme.spec.ts` clicked the toggle and read
   * the old theme. Six specs had the same shape, `goto` then a click or a key,
   * so the wait is here rather than in six places and the seventh.
   *
   * Only for a `goto` that asked to wait for the page. A caller passing
   * `waitUntil: "domcontentloaded"` or `"commit"` wants the page early, and
   * those callers go through `settle`, which waits for hydration itself.
   */
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      const waitUntil = options?.waitUntil ?? "load";
      if (waitUntil === "load" || waitUntil === "networkidle") await hydrated(page);
      return response;
    };
    await use(page);
  },
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    await watchPage(page, errors);

    await use(errors);

    expect(errors, "the page logged errors").toEqual([]);
  },
});

export { expect };

/**
 * Add a stylesheet to the page the way the page itself would: with its nonce.
 *
 * `page.addStyleTag` writes a bare inline `<style>`, and the content security
 * policy refuses one. `bypassCSP` would make it work by switching the
 * policy off, which is switching off the thing criterion 4 says these suites
 * watch — so the helper takes the nonce Next stamped on the page's scripts and
 * puts it on the style, which is what `src/lib/security/nonce.tsx` asks of any
 * component that writes one.
 */
export async function addTestStyle(page: Page, content: string) {
  await page.evaluate((css) => {
    const style = document.createElement("style");
    const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
    if (nonce) style.nonce = nonce;
    style.textContent = css;
    document.head.appendChild(style);
  }, content);
}

/**
 * Switch locale the way the panel does — a cookie, read per request.
 *
 * Playwright's `locale` option sets `Accept-Language`, which this panel reads
 * only as a fallback: the operator's choice is a cookie, and testing the
 * fallback would be testing the path an operator never takes twice.
 */
export async function useLocale(page: Page, locale: "en" | "fa") {
  // The origin comes from the page rather than from a literal. This read
  // `http://localhost:4311` — the default port — and `E2E_PORT` exists exactly
  // so a worktree can move it, so in a worktree the cookie was being set on an
  // origin nobody was serving and every caller silently stayed in English.
  const { origin } = new URL(page.url() === "about:blank" ? BASE_URL : page.url());
  await page.context().addCookies([{ name: "locale", value: locale, url: origin }]);
}

/**
 * Everything that is still moving, stopped.
 *
 * A sweep that measures a colour has to measure the colour a reader ends up
 * looking at, and Tailwind's `transition` utility is on enough of this panel
 * that toggling the theme class leaves a good deal of it interpolating for
 * 150ms. The visual suite already pins this — it has to, or a screenshot
 * catches a half-finished fade — and the accessibility sweep needs it for the
 * same reason one layer down: axe reads computed styles, and a computed style
 * mid-transition is a colour nobody ever sees.
 *
 * Deliberately smaller than the visual suite's version. That one also hides
 * scrollbars, which changes `clientWidth` — and `scrollable-region-focusable`
 * is decided by comparing `scrollWidth` to exactly that. A sweep that hid
 * scrollbars would be auditing a layout the panel does not have.
 */
export const STILL_CSS = `
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
`;

/**
 * The page has hydrated: every element React will own carries its fiber.
 *
 * A catalogue cell whose state is set by an effect draws its `default` in the
 * server's HTML and its real state only once hydrated — `Button`'s
 * `confirmed` is a `useDelayedFlag`, false on the server by construction. The
 * CI runner measured `/catalog/Button` before that, and reported `confirmed`
 * as indistinguishable from `default` in all twelve combinations; the failure
 * snapshot, taken a moment later, said *Saved* in every one. Reproduced here
 * at 8× CPU throttling, six runs of six.
 *
 * React exposes no hydration event, and the fiber key on a node is the one
 * signal it leaves: it is how React finds its own instance from the DOM, and
 * it is set as each node is claimed. So the wait is on the elements a
 * measurement reads — `main`, which every layout renders through
 * `MainContent`, and every catalogue cell — rather than on the document, which
 * hydrates first and says nothing about a boundary still suspended below it.
 *
 * Bounded and silent, like the rest of `settle`: a page that never hydrates
 * fails on whatever it then fails to show, which is a better sentence than a
 * timeout in a helper.
 */
export async function hydrated(page: Page, { capMs = 10_000 }: { capMs?: number } = {}) {
  await page
    .waitForFunction(
      () => {
        // A response Next did not render — a manifest, a text file — has
        // nothing to hydrate, and must not spend the cap finding that out.
        if (!document.querySelector('script[src*="/_next/"]')) return true;
        const owned = [...document.querySelectorAll("main, [data-catalog-state]")];
        return (
          owned.length > 0 &&
          owned.every((element) =>
            Object.keys(element).some((key) => key.startsWith("__reactFiber$")),
          )
        );
      },
      undefined,
      { timeout: capMs },
    )
    .catch(() => {});
}

/**
 * Wait until the page has stopped becoming itself.
 *
 * Three of this suite's flakes were one mistake wearing three faces: the test
 * measured while the page was still arriving. `domcontentloaded` returns
 * before the fonts are swapped, before a `dynamic(..., { ssr: false })` cell
 * has mounted, and before React has finished hydrating — and each of those
 * changes what the next line asserts on.
 *
 *  - **Fonts.** A fallback face is wider, so the tab list inside `DetailShell`
 *    overflows its `overflow-x-auto` box and axe reports a scrollable region
 *    that the real face never produces.
 *  - **Lazy cells.** `RichTextField`'s read-only preview is a separate chunk
 *    (`ssr: false`, because the sanitiser needs a `DOMParser`), so the link it
 *    renders exists only once that chunk lands. Sampling first recorded a
 *    style snapshot with the row missing — and `--update-snapshots` then wrote
 *    that absence down as the expectation.
 *
 * The quiet period is what covers the second one without naming it. Waiting
 * for a particular component to appear would fix `RichTextField` and leave the
 * next lazy cell to be discovered the same way.
 *
 * Capped, because not everything settles: `LogTail` streams lines and
 * `Spinner` turns. Those pages spend the cap and carry on, which is correct —
 * the cap is a bound on waiting, not a claim that the page went quiet.
 *
 * The quiet period is 300ms rather than 150ms, and the difference was measured
 * rather than guessed. A quiet period is a proxy for "hydration finished", and
 * a proxy fails when a pause is longer than the window: at twice the configured
 * worker count, `Select`'s hidden native `<select>` — which Radix mounts on the
 * client — arrived *after* 150ms of silence, so the style snapshot was taken
 * without it and the run failed against a baseline that has it. Doubling the
 * window closed that at a cost of a few seconds across the suite.
 *
 * **And the quiet period is not asked to mean "hydrated" any more**, because
 * it cannot: hydration attaches to the server's DOM without changing it, so a
 * page still waiting to hydrate is exactly as quiet as one that finished.
 * `hydrated` below waits for that first, and the quiet period is then only
 * asked about what the page does next — an effect, a timer, a late mount.
 */
export async function settle(
  page: Page,
  { quietMs = 300, capMs = 2_000 }: { quietMs?: number; capMs?: number } = {},
) {
  await hydrated(page);
  await page.evaluate(() => document.fonts.ready);
  // Images too. `Avatar` renders a real file, and an `<img>` finishing its
  // decode is not a mutation, so the quiet period below cannot see it — the
  // screenshot came out with the frame drawn and the face missing.
  //
  // Events rather than `decode()`, and capped. `Avatar`'s `empty` state has no
  // `src` at all, and `decode()` on an image that will never load does not
  // reject — it simply never settles, which turned a flaky test into a
  // two-minute timeout. `error` fires for that case; the cap covers whatever
  // fires nothing.
  await page.evaluate(
    (imageCapMs) =>
      Promise.all(
        [...document.images].map(
          (image) =>
            new Promise<void>((resolve) => {
              if (image.complete) return resolve();
              const done = () => resolve();
              image.addEventListener("load", done, { once: true });
              image.addEventListener("error", done, { once: true });
              window.setTimeout(done, imageCapMs);
            }),
        ),
      ).then(() => undefined),
    1_000,
  );
  await page.evaluate(
    ({ quietMs, capMs }) =>
      new Promise<void>((resolve) => {
        let quiet: number | undefined;
        // A `setTimeout` rather than `performance.now()`: the visual suite
        // fixes the clock, and a helper that both suites share must not depend
        // on which clock APIs a caller has replaced.
        const cap = window.setTimeout(finish, capMs);
        const observer = new MutationObserver(rearm);

        function finish() {
          window.clearTimeout(cap);
          window.clearTimeout(quiet);
          observer.disconnect();
          resolve();
        }
        function rearm() {
          window.clearTimeout(quiet);
          quiet = window.setTimeout(finish, quietMs);
        }

        observer.observe(document.body, { subtree: true, childList: true, attributes: true });
        rearm();
      }),
    { quietMs, capMs },
  );
  await paint(page);
}

/**
 * One committed frame.
 *
 * Two `requestAnimationFrame`s, because the first only proves a frame was
 * *scheduled*; the style computed after the second is one the compositor has
 * been through. This replaced a `waitForTimeout(50)` that was racing a 150ms
 * transition and losing about one run in three.
 */
export async function paint(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/** The fixture operator's credentials, from `src/lib/api/fixtures/upstream.ts`. */
export const OPERATOR = { email: "operator@example.test", password: "fixture" };
