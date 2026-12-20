/**
 * The panel shell's own guidance.
 *
 * Authored here rather than in a component, which is the rule
 * `help-and-onboarding` opens with: guidance written inline becomes
 * untranslatable, unmaintainable and impossible to turn off.
 *
 * **Two steps, not five.** The skill's most emphatic rule is that a tour is
 * not a fix for a confusing screen — a five-step tour documents a design
 * problem rather than solving it. These are the two things about the shell
 * that are genuinely not self-evident: that ⌘K reaches everything, and that
 * the sidebar and the bottom bar are one tree rather than two menus. Anything
 * else about the shell is either obvious or should be made obvious.
 */
import type { HelpRegistration } from "@/lib/help/types";

/** Anchor ids. Declared here so a step and its target cannot drift apart. */
export const SHELL_ANCHORS = {
  palette: "shell-palette",
  navigation: "shell-navigation",
} as const;

export const shellHelp: HelpRegistration = {
  screen: "shell",
  tour: {
    id: "shell",
    // Raise this when the shell changes, and everyone who saw the old tour
    // sees the new one. Without it a screen is redesigned and nobody is told.
    version: 1,
    titleKey: "tour.shell.title",
    steps: [
      {
        target: SHELL_ANCHORS.palette,
        titleKey: "tour.shell.palette-title",
        bodyKey: "tour.shell.palette-body",
        placement: "block-end",
      },
      {
        target: SHELL_ANCHORS.navigation,
        titleKey: "tour.shell.navigation-title",
        bodyKey: "tour.shell.navigation-body",
        placement: "inline-end",
        // Below `lg` the sidebar is not rendered at all, so this step is
        // legitimately absent for anyone on a phone — which is exactly what
        // `optional` is for.
        optional: true,
      },
    ],
  },
  topics: [
    { id: "palette", titleKey: "topic.palette-title", bodyKey: "topic.palette-body" },
    { id: "language", titleKey: "topic.language-title", bodyKey: "topic.language-body" },
  ],
};
