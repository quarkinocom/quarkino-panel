/**
 * One render, the whole world.
 *
 * A component test that assembles its own providers is a test that will one
 * day assemble a *different* set from the app's, pass, and be lying. So there
 * is exactly one helper, it mounts the same stack `src/app/layout.tsx` does, in
 * the same order, and the things a test wants to vary — locale, direction,
 * theme, what the query client already holds — are options on it rather than
 * scaffolding a test writes out.
 *
 * The order matters and is not alphabetical. `QueryProvider` is outermost
 * because a query outlives the screen that started it; `LocaleProvider` is
 * inside branding because direction is derived from locale and Radix's
 * `DirectionProvider` lives in it; `ToastProvider` is innermost because
 * anything can raise a toast.
 */
import * as React from "react";
import { cleanup, render, type RenderOptions, type RenderResult } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { PORTAL_ROOT_ID } from "../../src/components/ui/portal-container.ts";
import { BrandingProvider } from "../../src/components/common/BrandingProvider.tsx";
import { ToastProvider } from "../../src/components/ui/toast.tsx";
import { SidebarProvider } from "../../src/context/SidebarProvider.tsx";
import { ThemeProvider } from "../../src/context/ThemeProvider.tsx";
import { THEME_STORAGE_KEY } from "../../src/context/theme-init.ts";
import { LocaleProvider } from "../../src/i18n/LocaleProvider.tsx";
import { fallbackBrand } from "../../src/config/brand.ts";
import { localeDirection, type Locale } from "../../src/i18n/config.ts";

import en from "../../messages/en.json" with { type: "json" };
import fa from "../../messages/fa.json" with { type: "json" };

const MESSAGES = { en, fa } as const;

export interface PanelRenderOptions extends Omit<RenderOptions, "wrapper"> {
  /** `fa` brings Persian *and* right-to-left; they are one setting, as in the app. */
  locale?: Locale;
  theme?: "light" | "dark";
  /** Pre-seeded cache, for a component that reads a query it did not start. */
  queryClient?: QueryClient;
}

export interface PanelRenderResult extends RenderResult {
  queryClient: QueryClient;
  /** The element layered surfaces portal into — menus, dialogs, the palette. */
  layerRoot: HTMLElement;
}

/**
 * A query client that fails loudly instead of quietly retrying.
 *
 * The app's defaults are argued in `data-layer` and are right for a panel: 60s
 * stale, refetch on focus. They are wrong for a test — a retry turns one
 * failed assertion into a timeout three seconds later, and the error names the
 * wait rather than the cause.
 */
function testQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0, refetchOnWindowFocus: false },
      // `gcTime: 0` here too: a mutation's cache entry otherwise holds a
      // five-minute timer, and `node --test` waits for it before it exits.
      mutations: { retry: false, gcTime: 0 },
    },
  });
}

/**
 * Render a component the way the panel renders it.
 *
 * `dir` and `lang` go on the container rather than on `<html>`, because a test
 * renders into a detached div and the CSS the panel ships keys off the nearest
 * `[dir]` — the same thing the `rtl:` variant does.
 */
export function renderPanel(
  ui: React.ReactNode,
  { locale = "en", theme = "light", queryClient, ...options }: PanelRenderOptions = {},
): PanelRenderResult {
  /**
   * Everything from the previous render, gone.
   *
   * React Testing Library normally registers this as an `afterEach` — but it
   * only does so when it recognises the framework's globals, and `node --test`
   * exposes none. Without it `screen` queries a body holding every tree the
   * file has ever rendered, and the failure is *"found multiple elements with
   * the role button and name Save"* on the second test rather than on the
   * first. Doing it here rather than asking every file to remember an
   * `afterEach` is the difference between a convention and a rule.
   */
  cleanup();
  document.getElementById(PORTAL_ROOT_ID)?.remove();

  const client = queryClient ?? testQueryClient();

  // The theme is a class on the document element in the app, and components
  // read it from there — `useThemeVersion` watches exactly this.
  document.documentElement.className = theme === "dark" ? "dark" : "";
  // And stored as the operator's choice, which is what a forced theme is.
  // `ThemeProvider` re-applies the rule when it mounts — the stored choice,
  // else the system — and the stubbed system is light, so a class set
  // here without its choice was undone before the first assertion.
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  document.documentElement.lang = locale;
  document.documentElement.dir = localeDirection[locale];

  // Portalled surfaces need somewhere to go. The app renders this as the last
  // child of body; a test that forgets it gets a dialog that renders nowhere
  // and an assertion that fails for the wrong reason.
  let layerRoot = document.getElementById(PORTAL_ROOT_ID);
  if (!layerRoot) {
    layerRoot = document.createElement("div");
    layerRoot.id = PORTAL_ROOT_ID;
    document.body.appendChild(layerRoot);
  }

  function Providers({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <BrandingProvider brand={fallbackBrand}>
          <LocaleProvider locale={locale} messages={MESSAGES[locale]}>
            <ThemeProvider>
              <SidebarProvider>
                <ToastProvider>
                  <div dir={localeDirection[locale]} lang={locale}>
                    {children}
                  </div>
                </ToastProvider>
              </SidebarProvider>
            </ThemeProvider>
          </LocaleProvider>
        </BrandingProvider>
      </QueryClientProvider>
    );
  }

  const result = render(ui, { wrapper: Providers, ...options });
  return { ...result, queryClient: client, layerRoot };
}

/** The messages a test needs when it asserts on a translated string. */
export const messages = MESSAGES;
