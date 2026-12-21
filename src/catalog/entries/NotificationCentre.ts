import type { CatalogMeta } from "../types";

export const notificationCentreEntry: CatalogMeta = {
  name: "NotificationCentre",
  importPath: "@/components/ui/notification-centre",
  sourcePath: "src/components/ui/notification-centre.tsx",
  kind: "composed",
  summary: "The bell, and an inbox that only exists where the backend has one.",
  whenNotToUse:
    "For something the operator must act on now. A notification is what happened while they were elsewhere; a thing that blocks work is a dialog or an alert on the screen that owns it.",
  keywords: ["notification", "bell", "inbox", "unread", "alerts", "activity", "badge"],
  skills: ["ux", "operator-experience", "a11y-rtl", "i18n", "security-review"],
  related: ["Popover", "RelativeTime", "EmptyState", "Toast", "Badge"],
  variants: {},
  states: ["default", "loading", "empty", "error", "read-only"],
  /**
   * The shut bell carries a count and nothing else.
   *
   * A pending inbox, an empty one and a failed one all have nothing to count,
   * so all three cells are the same button until the panel is open — measured,
   * not assumed: the three render byte-for-byte identical markup, down to the
   * `aria-label`, and only `default` differs because it has an unread badge.
   *
   * `loading` was not in the list of 23 and belongs there. It was passing
   * because `judge` reports the second cell of a matching pair and not the
   * first: `empty` and `error` matched it, both carried a record, and the
   * excuses covered a third state nobody had written one for.
   */
  overlay: {
    open: "click",
    states: ["loading", "empty", "error"],
  },
  undemonstrated: {
    "read-only":
      "There is no source at all here, so there is no bell. The empty cell is exactly what an operator meets on a backend with no inbox, which is the behaviour this state is about.",
  },
  props: [
    {
      name: "source",
      type: "NotificationSource",
      description:
        "Omitted where the backend has no inbox, and then the bell does not render. A bell that never fills teaches an operator to stop looking at bells.",
    },
    {
      name: "allHref",
      type: "string",
      description:
        "A fork with a full notifications screen links to it. Absent, and the footer is not rendered rather than being a link to nowhere.",
    },
    {
      name: "caption",
      type: "string",
      description:
        "A word under the bell, where the trigger is one tab of a bottom bar. The accessible name already says more, so it is drawn and not announced twice.",
    },
  ],
  example: `<NotificationCentre source={notifications} allHref="/notifications" />`,
};
