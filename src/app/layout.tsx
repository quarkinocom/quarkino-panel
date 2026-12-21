import type { Metadata, Viewport } from "next";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { cookies, headers } from "next/headers";
import localFont from "next/font/local";
import "./globals.css";
import { PortalRoot } from "@/components/common/PortalRoot";
import { RouteProgress } from "@/components/common/RouteProgress";
import { SkipLink } from "@/components/common/SkipLink";
import { ToastProvider } from "@/components/ui/toast";
import { localeDirection, type Locale } from "@/i18n/config";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { BrandingProvider } from "@/components/common/BrandingProvider";
import { CHROME_COLORS } from "@/lib/branding/chrome";
import { brandingToCss } from "@/lib/branding/tokens";
import { loadBranding } from "@/lib/branding/load";
import { SessionSeedProvider } from "@/lib/api/react/session-seed";
import { readServerSession } from "@/lib/api/session/server-session";
import { loadWorkspaces } from "@/config/workspaces";
import { WORKSPACE_COOKIE } from "@/lib/workspace/resolve";
import { WorkspaceProvider } from "@/lib/workspace/WorkspaceProvider";
import { SidebarProvider } from "@/context/SidebarProvider";
import { QueryProvider } from "@/lib/api/react/QueryProvider";
import { MotionProvider } from "@/lib/motion";
import { ThemeProvider, themeInitScript } from "@/context/ThemeProvider";
import { NonceProvider } from "@/lib/security/nonce";
import { NONCE_BOOTSTRAP_SCRIPT } from "@/lib/security/nonce-bootstrap";

/**
 * Outfit, vendored for the reason Vazirmatn already was — and the reason is a
 * red pipeline rather than a preference.
 *
 * `next/font/google` fetches the face **at build time**, so a runner that
 * cannot reach `fonts.gstatic.com` fails the `build` job and every gate after
 * it is skipped. That happened on two consecutive `main` pipelines, on a tree
 * nothing was wrong with, and the panel had one foot in a network it does not
 * otherwise need: Vazirmatn was already local, and this was the only thing in
 * the build asking the internet a question.
 *
 * **Two faces rather than one, because Google serves the family in subsets and
 * `next/font/local` cannot give each file its own `unicode-range`.** The stack
 * in `globals.css` names both, and a font stack falls back *per glyph*: a
 * character the latin file does not carry is drawn from the latin-ext one. So
 * nothing is lost against what the hosted version served, and a browser still
 * fetches the second file only if a page actually needs a character from it.
 *
 * The bytes are the ones Google served for `subsets: ["latin"]`, and the
 * descriptors are copied from the CSS it returned: variable, 100–900, swap.
 * Licence sits beside them: src/app/fonts/Outfit-OFL.txt.
 */
const outfitLatin = localFont({
  src: "./fonts/outfit-latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-latin",
  /**
   * Off **here and nowhere else**, and this is the load-bearing line.
   *
   * `next/font` appends a metric-adjusted `local(Arial)` face to each family's
   * variable, so leaving it on both put `"outfitLatin Fallback"` *between* the
   * two real faces. Arial has the latin-ext glyphs, so a `ş` would have been
   * drawn in Arial and the second file would never have been reached — the
   * exact regression vendoring the subsets is meant to avoid, and invisible in
   * anything but a per-glyph check.
   *
   * So the adjusted fallback is declared once, on the *last* real face below,
   * where it sits behind both of them.
   */
  adjustFontFallback: false,
});

const outfitLatinExt = localFont({
  src: "./fonts/outfit-latin-ext.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-latin-ext",
});

/**
 * Vazirmatn, vendored into the repo and served from our own origin — no CDN and
 * no build-time fetch, so the panel renders identically on a machine with no
 * internet and nothing leaks to a third party about who is using it.
 *
 * The variable file covers 100–900 in one 109 KB request, instead of nine
 * static weights. Licence sits beside it: src/app/fonts/Vazirmatn-OFL.txt.
 */
const vazirmatn = localFont({
  src: "./fonts/vazirmatn-variable.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-persian",
});

// Every page only sets its own short title; the product name is appended here
// so it lives in exactly one place.
export async function generateMetadata(): Promise<Metadata> {
  const { brand } = await loadBranding();
  return {
    title: { template: brand.titleTemplate, default: brand.defaultTitle },
    description: brand.description,
    // A favicon supplied at runtime replaces the bundled one; `icon.png` in
    // this directory is what answers when nothing does.
    ...(brand.logo.favicon ? { icons: { icon: brand.logo.favicon } } : {}),
  };
}

/**
 * `viewportFit: "cover"` is what makes `env(safe-area-inset-*)` resolve to
 * anything but zero. Without it the bottom bar sits under the home indicator
 * on a notched phone and the padding that was supposed to save it is 0px.
 */
export const viewport: Viewport = {
  viewportFit: "cover",
  // The colour a phone's browser paints around the page, per scheme — the
  // header's, so bar and header read as one strip. A dark system with a
  // light choice gets the dark bar: the meta follows the system, and the stored
  // choice is only known to the script that runs after it.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: CHROME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: CHROME_COLORS.dark },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = (await getLocale()) as Locale;
  const messages = await getMessages();
  const { brand, remote } = await loadBranding();
  // Beside branding, for branding's reason: in the first HTML, so the account
  // menu and every `can()` answer the same on both sides of hydration.
  const sessionSeed = await readServerSession();
  // The operator's workspaces are theirs, so none are asked for before sign-in
  //. The remembered one is read here so the first paint agrees with it.
  const workspaces = sessionSeed.session || sessionSeed.hasCredential ? await loadWorkspaces() : [];
  const rememberedWorkspace = (await cookies()).get(WORKSPACE_COOKIE)?.value ?? null;
  const brandingCss = brandingToCss(remote);
  // Made by `src/proxy.ts` for this response and named in its policy. Absent
  // only where the proxy did not run, and then there is no policy to satisfy.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const t = await getTranslations("common");

  return (
    // The init script below sets `class="dark"` before hydration, which React
    // would otherwise report as a server/client mismatch.
    <html
      lang={locale}
      dir={localeDirection[locale]}
      /*
        The font variables go on <html>, not <body>. Custom properties inherit
        downward only, so `:root { --app-font: var(--font-persian) }` cannot see
        a variable declared on the body — and `var()` on an undefined property
        with no fallback invalidates the whole declaration rather than falling
        through to the next family in the list.
      */
      className={`${outfitLatin.variable} ${outfitLatinExt.variable} ${vazirmatn.variable}`}
      suppressHydrationWarning
    >
      {/*
        Both faces load and are exposed as CSS variables; the active one is
        chosen by locale in globals.css. Outfit carries no Persian glyphs, so a
        Persian panel left on Outfit silently falls back to whatever the OS
        happens to have — which is why this is per-locale, not one stack.
      */}
      {/*
        The ground the whole panel is painted on, and it has to name a *text*
        colour as well as a background.

        This was `dark:bg-gray-900` — a background, in one theme, reaching past
        the semantic tier to a raw grey. So `body` had no colour at all and
        every element that did not set its own inherited the browser default:
        **black**. In light that is readable by luck; in dark it is black on
        near-black, a contrast of 1.2:1, which is not text so much as a rumour
        of one.

        Found by the accessibility sweep, which reported it 172 times
        across 24 components before it was clear they were all one line.

        On paper the ground is the surface: the page's grey is how a
        screen lifts a card off it, and printed with backgrounds on it is a
        grey sheet with a white card in it.
      */}
      <body className="bg-background print:bg-surface text-foreground">
        {/*
          Paints the stored theme — or the system's, when nothing is stored
          — before hydration, so there is no flash.
          First child of <body> rather than inside an explicit <head>: the App
          Router builds the head itself, and a <head> element here breaks server
          rendering outright. Still runs before any body content paints.
        */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/*
          Hands the nonce to the libraries that inject a `<style>` from
          JavaScript and look for it in a global — ApexCharts and Radix's
          scroll lock. Before any bundle runs, and with no nonce in its text:
          it reads its own. See `nonce-bootstrap.ts`.
        */}
        {nonce && (
          <script nonce={nonce} dangerouslySetInnerHTML={{ __html: NONCE_BOOTSTRAP_SCRIPT }} />
        )}
        {/*
          One of five uses of dangerouslySetInnerHTML in this repo, each
          with a written justification as `security-review` asks — and each
          one also admitted by the content security policy only because it
          carries the nonce or matches a hash.

          Every value in this string has been through an allowlist parser in
          `lib/branding/validate.ts` — a colour is `#rrggbb` or it is dropped,
          a font family is letters and spaces or the whole stack is dropped.
          Nothing the config endpoint sent survives verbatim except characters
          that cannot leave a declaration, so the string cannot close our rule
          and open its own. `scripts/check-branding.mjs` asserts that, both by
          feeding it hostile payloads and by checking the output alphabet.

          It renders here, on the server, in the first HTML the browser gets —
          which is why there is no flash of the fallback brand: the fallback is
          never painted, not merely painted briefly.
        */}
        {brandingCss && <style nonce={nonce} dangerouslySetInnerHTML={{ __html: brandingCss }} />}
        {/*
          With JavaScript unavailable — a locked-down browser, a chunk that
          failed to load — the server's HTML still arrives and nothing on it
          works. It used to say nothing at all. This says what to do,
          in the page's language, and is the first thing on the page.
        */}
        <noscript>
          <p className="border-warning/30 bg-warning-subtle text-foreground text-theme-sm border-b px-4 py-3 text-center">
            {t("noscript")}
          </p>
        </noscript>
        {/* The cache wraps everything, because a query can be started by any
            screen and its result outlives the screen that asked for it. It
            carries no backend of its own — an <ApiProvider> supplies that, and
            a fork is what chooses one. */}
        {/* Outermost of all: anything below may write a `<style>`, and the
            policy refuses one without this response's nonce. */}
        <NonceProvider nonce={nonce}>
          {/* Outside everything, because anything may animate and `m` needs its
            features from a provider above it. `reducedMotion="user"` is set
            there, which is what keeps "no component opts in" true now that
            some of the motion is JavaScript rather than CSS. */}
          <MotionProvider>
            <QueryProvider>
              <SessionSeedProvider seed={sessionSeed}>
                <BrandingProvider brand={brand}>
                  <LocaleProvider locale={locale} messages={messages}>
                    <ThemeProvider>
                      <SidebarProvider>
                        <ToastProvider>
                          {/* The first tab stop on every route, whatever the
                            route's own layout draws. */}
                          <SkipLink />
                          {/* Above every other layer, and never blocking: the current
                      page stays usable until the next one replaces it. */}
                          <RouteProgress />
                          <WorkspaceProvider
                            workspaces={workspaces}
                            remembered={rememberedWorkspace}
                          >
                            {children}
                          </WorkspaceProvider>
                        </ToastProvider>
                      </SidebarProvider>
                    </ThemeProvider>
                  </LocaleProvider>
                </BrandingProvider>
              </SessionSeedProvider>
            </QueryProvider>
          </MotionProvider>
        </NonceProvider>
        {/* Last child of body: every layered surface portals in here. */}
        <PortalRoot />
      </body>
    </html>
  );
}
