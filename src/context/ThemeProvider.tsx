"use client";

import type React from "react";
import { createContext, useCallback, useContext, useEffect } from "react";

import { useThemeVersion } from "@/hooks/useThemeVersion";

import { prefersDark, SYSTEM_DARK_QUERY, THEME_STORAGE_KEY as STORAGE_KEY } from "./theme-init";

type Theme = "light" | "dark";

type ThemeContextType = {
  theme: Theme;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// The script itself lives in `theme-init.ts`, a plain module, because the
// content security policy allows it by hash and the proxy has to import it
// without importing React.
export { themeInitScript } from "./theme-init";

/**
 * The class on `<html>` is the theme. Nothing here holds a second copy.
 *
 * This was `useState(readTheme)` plus an effect that wrote the class back, and
 * the two could not agree across hydration. `readTheme` returns `"light"` on
 * the server — there is no `document` — while `themeInitScript` has *already*
 * put `dark` on `<html>` before React runs. So the server sent a toggle marked
 * off and the browser rendered one marked on, and React 19 does not patch a
 * mismatched attribute up: it keeps the server's and says so. The switch then
 * sat at `aria-checked="false"` **for the rest of the page's life**, telling
 * every operator who had chosen dark that dark was off. Not a console warning
 * with a cosmetic symptom — the control lied, and only about the choice the
 * operator had actually made.
 *
 * Reading it as an external store is what fixes it rather than papers over it.
 * `useSyncExternalStore` is built for exactly this split: React renders the
 * server snapshot while hydrating, then re-renders with the browser's. There is
 * no mismatch to warn about, because the two are not supposed to match.
 *
 * `useThemeVersion` is that store, already in the repo and already watching the
 * class for `ChartCanvas`. Sharing it means one subscription and one source of
 * truth — and the DOM is the right one, because the class is also set by things
 * that are not this context: the pre-hydration script, and whatever switcher a
 * fork ships.
 */
function useAppliedTheme(): Theme {
  return useThemeVersion().split(/\s+/).includes("dark") ? "dark" : "light";
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = useAppliedTheme();

  /**
   * An operator who has not chosen follows the system **while the panel is
   * open**, not only when it loads: a system that turns dark at sunset
   * turns the panel with it. `prefersDark` answers the stored choice first, so
   * once the operator has chosen, a system change moves nothing.
   *
   * It writes the class and nothing else — the store `useAppliedTheme` reads —
   * which is why this is an effect that subscribes rather than state an effect
   * copies. And it never writes storage: following the system is not a choice.
   */
  useEffect(() => {
    let media: MediaQueryList;
    try {
      media = window.matchMedia(SYSTEM_DARK_QUERY);
    } catch {
      return;
    }
    const follow = () => document.documentElement.classList.toggle("dark", prefersDark());
    // Once now as well: a system that changed between the init script and
    // hydration fired its event before anything was listening. Found by the
    // e2e test changing the system straight after `load`.
    follow();
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, []);

  /**
   * Writes the store, rather than state that an effect copies into the store.
   *
   * The `MutationObserver` behind `useAppliedTheme` is what re-renders every
   * reader, so a fork's own switcher toggling the class directly now moves this
   * panel too — under the old arrangement it would not have noticed.
   *
   * Storage is written here and only here. The effect this replaced wrote it on
   * mount as well, so a first-time visitor who never touched the control still
   * had `theme=light` persisted for them.
   */
  const toggleTheme = useCallback(() => {
    const next: Theme = document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode, blocked site data).
      // The theme still applies for the rest of this session.
    }
  }, []);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
