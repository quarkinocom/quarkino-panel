"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { HeadingLevelProvider } from "@/components/ui/heading-level";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/context/ThemeProvider";

type Direction = "ltr" | "rtl" | "auto";

interface Preview {
  direction: Direction;
  showCode: boolean;
}

const PreviewContext = React.createContext<Preview>({ direction: "auto", showCode: false });
export const usePreview = () => React.useContext(PreviewContext);

/**
 * The catalogue's global toggles.
 *
 * `component-catalog` asks for theme, direction and locale as catalogue-wide
 * switches, so checking a component across the eight combinations is a few
 * clicks rather than a rebuild.
 *
 * Two of them already exist as app-wide controls in the header — the theme
 * toggle and the locale switcher — and duplicating them here would give the
 * reader two switches for one setting. So the catalogue adds the one the app
 * does not have: a **direction override for the preview only**. Direction is
 * derived from locale everywhere else in this base (`a11y-rtl` is firm that it
 * is never a per-component prop), which makes checking a component right-to-left
 * otherwise mean switching language and losing the English labels you were
 * reading.
 */
export function CatalogShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("catalog");
  const { theme, toggleTheme } = useTheme();
  const [direction, setDirection] = React.useState<Direction>("auto");
  const [showCode, setShowCode] = React.useState(false);

  return (
    <PreviewContext.Provider value={{ direction, showCode }}>
      <div className="border-border bg-surface rounded-panel mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 border p-4">
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">{t("direction")}</legend>
          <span className="text-theme-xs text-foreground-subtle font-medium">{t("direction")}</span>
          {(["auto", "ltr", "rtl"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={direction === value}
              onClick={() => setDirection(value)}
              className={
                direction === value
                  ? "bg-primary text-theme-xs text-on-primary rounded-control px-2.5 py-1 font-medium"
                  : "text-theme-xs text-foreground-muted hover:text-foreground focus-visible:outline-ring rounded-control px-2.5 py-1 font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
              }
            >
              {t(`direction-${value}`)}
            </button>
          ))}
        </fieldset>

        <label className="text-theme-xs text-foreground-subtle flex items-center gap-2 font-medium">
          <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
          {t("dark")}
        </label>

        <label className="text-theme-xs text-foreground-subtle flex items-center gap-2 font-medium">
          <Switch checked={showCode} onCheckedChange={setShowCode} />
          {t("show-code")}
        </label>

        <p className="text-theme-xs text-foreground-subtle">{t("locale-hint")}</p>
      </div>
      {children}
    </PreviewContext.Provider>
  );
}

/**
 * One preview cell.
 *
 * The direction override lands here rather than on the page, so a `dir` on the
 * cell is what Radix's own poppers read — the whole point is to see a real
 * component mirror, not a page with its text reversed.
 */
export function PreviewFrame({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const { direction } = usePreview();
  return (
    // Named in the DOM so a test can address one cell. An added state that
    // renders nothing is a worse outcome than an undeclared one, and "worse
    // than nothing" is not something a screenshot diff reports.
    <figure data-catalog-state={label} className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex items-baseline gap-2">
        <span className="text-theme-xs text-foreground font-medium">{label}</span>
        {hint && <span className="text-theme-xs text-foreground-subtle">{hint}</span>}
      </figcaption>
      <div
        dir={direction === "auto" ? undefined : direction}
        className="border-border bg-background rounded-panel flex min-h-24 items-center justify-center border p-4"
      >
        {/* A cell sits under its combination's `h2`, so a title in it is an
            `h3` — the catalogue's outline, handed down the way a page hands
            down its own. A component that ignores it and writes a level
            of its own is what the sweep's `heading-order` now reports. */}
        <HeadingLevelProvider level={3}>{children}</HeadingLevelProvider>
      </div>
    </figure>
  );
}
