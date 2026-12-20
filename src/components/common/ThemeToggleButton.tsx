"use client";
// A hook-using component reached from a **server** layout since the move of the
// auth pages onto it. It had always been a client component in practice —
// every importer was one — and the directive is what says so at the boundary
// rather than by luck of who imported it.
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import React from "react";
import { useTheme } from "../../context/ThemeProvider";

export const ThemeToggleButton: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const t = useTranslations("common.theme");

  return (
    <button
      type="button"
      onClick={toggleTheme}
      // Two icons and no text: without a name it announces as "button".
      aria-label={t("toggle")}
      // And its state, which it never said: "Toggle dark mode" alone
      // does not tell a screen reader whether dark mode is on. `theme` reads
      // the class that is painted, through the store that cannot mismatch on
      // hydration, so what is announced is what is on screen — including a
      // dark that came from the system rather than from this button.
      aria-pressed={theme === "dark"}
      // The semantic tier, and the corner role its neighbours take. This
      // button was the only one in the header row still on raw palette steps
      // (`border-gray-200 bg-white`), which do not re-theme, *and* the only
      // shape argument for the circles around it.
      className="border-border bg-surface text-foreground-subtle hover:bg-surface-raised hover:border-border-strong focus-visible:outline-ring rounded-control relative flex h-11 w-11 items-center justify-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <Sun aria-hidden="true" className="hidden size-5 dark:block" />
      <Moon aria-hidden="true" className="size-5 dark:hidden" />
    </button>
  );
};
