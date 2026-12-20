/** Where the operator's theme choice is kept in this browser. */
export const THEME_STORAGE_KEY = "theme";

/**
 * The theme, painted before React runs.
 *
 * **It stays in the browser deliberately, even where a backend has an
 * endpoint for it.** It was checked
 * whether the panel should follow one and the answer is no, for a mechanical
 * reason rather than a preference: this script is what stops the flash, it runs
 * from the first bytes of `<body>`, and a value that needs a round trip cannot
 * be there. Wiring it would mean either painting the wrong theme first — the
 * flash the script exists to remove — or blocking the first paint on a request.
 *
 * A fork that wants the theme to follow an operator between machines writes it
 * to that endpoint **on change**, and seeds `localStorage` from the session on
 * sign-in. The seam is this script's storage key, not a store, and that is why
 * there is no `ThemeStore` interface beside `SavedViewStore` and
 * `ColumnPreferenceStore`.
 *
 * **Its text is part of the security policy.** The content security policy
 * allows this one inline script by its SHA-256 (`src/lib/security/policy.ts`),
 * which is what lets `global-error.tsx` run it too — that page is a client
 * component and has no way to learn the request's nonce. Change a character
 * and the hash changes with it, because both are computed from this constant;
 * write a *second* inline script and it is refused.
 */
/**
 * The system's preference, asked when the operator has not chosen.
 *
 * Before this nothing in `src/` read it: an operator whose system is dark got
 * the panel light until they found the toggle. The toggle keeps its two
 * states, and *no choice stored* is the third — **follow the system** — so the
 * header's control is unchanged and nobody has to find a setting to get the
 * right theme. An explicit choice, either way, still wins and still survives a
 * reload.
 */
export const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Whether the panel should be dark: the stored choice, else the system.
 *
 * The same rule as `themeInitScript` below, in a form a component can call —
 * `global-error.tsx` re-applies it after hydration and `ThemeProvider` applies
 * it when the system changes. The two spellings are held equal by
 * `tests/lib/theme-init.test.ts`, which runs the script's text over every case.
 * Storage and `matchMedia` are asked separately so a browser refusing one
 * still gets the answer from the other.
 */
export function prefersDark(): boolean {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    // Blocked storage is "not chosen", not "light".
  }
  if (stored === "dark") return true;
  if (stored === "light") return false;
  try {
    return matchMedia(SYSTEM_DARK_QUERY).matches;
  } catch {
    return false;
  }
}

export const themeInitScript = `(function(){var t=null;try{t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})}catch(e){}try{if(t==="dark"||(t!=="light"&&matchMedia(${JSON.stringify(
  SYSTEM_DARK_QUERY,
)}).matches)){document.documentElement.classList.add("dark")}}catch(e){}})();`;
