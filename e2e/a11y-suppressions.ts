/**
 * Accessibility findings this gate knows about and does not fail on.
 *
 * There are two kinds, and the type keeps them apart because they are not the
 * same claim:
 *
 * - **`reason`** — the tool is wrong, and here is why the panel is right.
 * - **`issue`** — the tool is right, this is a real defect, and it is tracked.
 *
 * A list of rule ids with neither is how a gate gets widened one id at a time
 * until it reports nothing. Every entry here says which component, which rule,
 * and either why it is not a defect or where the defect is being fixed.
 *
 * Three properties keep it honest, all asserted by the sweep itself:
 *
 * - **An unused entry fails the build.** A rule that stops firing means the
 *   defect is fixed, and the exception outliving it is a hole nobody knows is
 *   open.
 * - **Per entry, never global.** "This rule is wrong everywhere" is a claim
 *   about the tool and belongs in a conversation with it, not in a config file.
 * - **A rule may be listed only where it actually fires**, so the list cannot
 *   be pre-emptively widened.
 */
export interface KnownFinding {
  /** The catalogue entry, exactly as `public/catalog.json` names it. */
  entry: string;
  /** The axe rule id, e.g. `color-contrast`. */
  rule: string;
  /** Why the tool is wrong. Mutually exclusive with `issue`. */
  reason?: string;
  /** Where the real defect is tracked. Mutually exclusive with `reason`. */
  issue?: string;
}

/**
 * A focusable `separator` with a value, reported by `focus-order-semantics`
 *. One argument, two entries — written once so the two cannot drift.
 */
const FOCUSABLE_SEPARATOR =
  "axe's own role table types `separator` as `structure` while listing `widget` among its " +
  "superclasses and requiring `aria-valuenow` — which only the focusable form carries. A " +
  "focusable separator with a value is ARIA 1.2's widget and the APG window-splitter pattern, " +
  "and `focus-order-semantics` reads the type alone.";

/**
 * Empty, and that is the point: every finding this gate has ever raised is now
 * fixed rather than listed. It has been fifteen entries, then three, then
 * none.
 *
 * The three that an earlier issue closed are worth remembering for how they were closed.
 * Two were controls named by a `placeholder` — which is not a name, and is
 * gone exactly when someone needs one. The third was `aria-required` on a
 * button, and the fix was not to special-case the date picker: `useFormField`
 * now knows which roles the attribute is defined for and moves the fact to
 * `aria-describedby` where it is not, so a control that presents an unusual
 * role cannot be given an illegal attribute by the thing that exists to spare
 * it from writing its own.
 *
 * The history below is kept because the *counting* lesson outlives the
 * findings.
 *
 * Every entry there was a **real defect**, found by this gate on its first run
 * and tracked rather than hidden.
 *
 * There were fifteen. Twelve were `color-contrast`, recorded against an earlier issue as
 * one finding wearing twelve names, and closing an earlier issue removed all twelve — but
 * not for the reason the entry gave. The note here said white on the status
 * fills plus `--color-primary` as text in dark, two root causes. Re-running
 * the sweep in report mode and reading the actual `fgColor`/`bgColor` pairs
 * found **five**: those two, plus `Badge`'s own un-ported palette, plus a
 * `<label>` faded to 2.32:1 beside a disabled control, plus the chips inside a
 * disabled multi-select at 2.93:1. A count taken from a diagnosis rather than
 * from the tool is a count that is wrong by however much the diagnosis was.
 */
export const SUPPRESSIONS: KnownFinding[] = [
  /**
   * Both of these arrived with an earlier issue, the first sweep that ever opened a
   * surface, and both are the same claim: a composite that moves focus with
   * the arrow keys scrolls itself, and axe cannot see that.
   *
   * `scrollable-region-focusable` passes an element that is focusable **or**
   * holds focusable content. A Radix menu and a Radix listbox are neither by
   * that test — the content carries `tabindex="-1"` and is focused
   * programmatically — and WCAG 2.1.1 is about whether the content is
   * *operable*, which is a different question.
   *
   * Measured on the built page rather than argued, because the same rule on
   * `Modal`, `Sheet` and `Popover` was real and was fixed in the same commit.
   * Pressing ArrowDown walks the highlight down the list and the browser scrolls
   * to whatever it focused; `End` lands on the last item and takes the scroller
   * with it:
   *
   *     DropdownMenu  open  scrollTop 0 of 780   End  scrollTop 780, focus "Delete"
   *     Select        open  scrollTop 0 of 1066  End  scrollTop 1066, focus "Row 40"
   *
   * The three that were fixed instead had no such answer: their bodies are text,
   * so nothing inside them takes focus and the scroller was genuinely
   * unreachable. That is the line between these two entries and those three —
   * not the rule, and not the component's library.
   */
  {
    entry: "DropdownMenu",
    rule: "scrollable-region-focusable",
    reason:
      "The `long` menu scrolls, and a menu is a roving-focus composite: ArrowDown moves the " +
      "highlight and the browser scrolls to it, End reaches the last item. Measured on the " +
      "built page — scrollTop 0 to 780 of 780. Giving the content a tab stop of its own would " +
      "put a second stop inside a surface whose whole keyboard contract is that Tab leaves it.",
  },
  {
    entry: "WorkspaceSwitcher",
    rule: "scrollable-region-focusable",
    reason:
      "The same menu as `DropdownMenu`'s, with more workspaces than it shows at once: a " +
      "roving-focus composite that scrolls to whatever the arrow keys reach.",
  },
  /**
   * An earlier issue switched `focus-order-semantics` on, an `experimental` rule, and three
   * of its findings are the rule's rather than the panel's. Every scroller it
   * reported was fixed instead; these are not scrollers.
   */
  {
    entry: "DataTable",
    rule: "focus-order-semantics",
    reason: "The column resize handle. " + FOCUSABLE_SEPARATOR,
  },
  {
    entry: "SplitView",
    rule: "focus-order-semantics",
    reason: "The divider between the panes. " + FOCUSABLE_SEPARATOR,
  },
  {
    entry: "ToggleGroup",
    rule: "focus-order-semantics",
    reason:
      'Radix\'s roving-focus group puts `tabindex="0"` on the group itself and moves focus to the ' +
      "pressed item the moment the group receives it, so no user ever rests on the group — the " +
      'same mechanism every Radix composite here uses. The group is `role="toolbar"`, which axe ' +
      "types as `structure`. The alternative is `rovingFocus={false}`: a tab stop per item.",
  },
  {
    entry: "Toast",
    rule: "focus-order-semantics",
    reason:
      "Radix's two focus proxies around the toast viewport: visually hidden, `aria-hidden`, " +
      '`tabindex="0"`, and each one moves focus into the viewport or out past it the moment it ' +
      "receives it — the F8 hotkey's keyboard path. Nothing is ever read on one. They exist only " +
      "while a toast is on screen, which is why the sweep meets them once the surface opens.",
  },
  {
    entry: "Select",
    rule: "scrollable-region-focusable",
    reason:
      "The `long` listbox, and the same measurement — ArrowDown walks the options and End " +
      "lands on Row 40 with scrollTop at its maximum of 1066. `Select` is the picker for an " +
      "option the OS popup cannot draw, and a native `<select>` popup is not focusable either.",
  },
];

/**
 * A route the sweep does not open, and why.
 *
 * The three properties above hold here unchanged, and the third one is what
 * makes this list safe: **an exclusion naming a file the router does not have
 * fails the build**, so a route that is deleted, renamed or made addressable
 * cannot leave a permanent hole behind it. Keyed by file rather than by URL
 * because the two entries below are precisely the routes that have no URL.
 */
export interface RouteExclusion {
  /** Repo-relative, exactly as `appRoutes()` reports it. */
  file: string;
  /** Why this route is not swept, and what covers it instead. */
  reason: string;
}

export const ROUTE_EXCLUSIONS: RouteExclusion[] = [
  {
    file: "src/app/(admin)/(catalog)/catalog/[name]/page.tsx",
    reason:
      "A dynamic segment has no address until a value is chosen, and this one's values are " +
      "the catalogue. The entry sweep in this same spec opens it once per entry in four " +
      "combinations, which is every value it can take.",
  },
  {
    file: "src/app/(admin)/people/people/[id]/page.tsx",
    reason:
      "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
      "it on a fixture record and runs the same axe rules there.",
  },
  ...["", "/edit"].map((page) => ({
    file: `src/app/(admin)/people/users/[id]${page}/page.tsx`,
    reason:
      "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
      "it on a fixture record and runs the same axe rules there.",
  })),
  ...["", "/edit", "/capabilities"].map((page) => ({
    file: `src/app/(admin)/people/roles/[id]${page}/page.tsx`,
    reason:
      "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
      "it on a fixture record and runs the same axe rules there.",
  })),
  ...["orders/[id]", "orders/[id]/edit", "orders/drafts/[id]", "orders/invoices/[id]"].map(
    (page) => ({
      file: `src/app/(admin)/commerce/${page}/page.tsx`,
      reason:
        "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
        "it on a fixture record and runs the same axe rules there.",
    }),
  ),
  ...[
    "system/security/blocks/[id]",
    "system/service-clients/[id]",
    "engagement/cases/[id]",
    "engagement/helpdesk/[id]",
    "engagement/helpdesk/canned-replies/[id]",
    "engagement/helpdesk/settings/teams/[id]",
    "engagement/helpdesk/settings/teams/[id]/agents",
    "engagement/helpdesk/settings/widgets/[id]",
    "engagement/helpdesk/settings/widgets/[id]/edit",
    "system/webhooks/[id]",
    "commerce/claims/[id]",
    "people/profile-fields/[id]/edit",
    "people/organizations/[id]",
    "people/organizations/[id]/edit",
    "people/organizations/[id]/teams/new",
    "people/organizations/[id]/teams/[teamId]",
    "people/organizations/[id]/teams/[teamId]/edit",
    "content/taxonomy/[id]",
    "content/taxonomy/[id]/edit",
    "content/taxonomy/[id]/terms/new",
    "content/taxonomy/[id]/terms/[termId]",
    "content/menus/[id]",
    "content/menus/[id]/edit",
    "engagement/submissions/[id]",
    "content/layout-templates/[id]",
    "engagement/forms/[id]",
    "engagement/forms/fields/[id]",
    "content/media/[id]",
    "content/media/[id]/edit",
    "content/translation/records/[entityType]/[id]",
    "content/translation/review/[id]",
    "content/translation/runs/[id]",
    "content/entries/[id]",
    "content/entries/[id]/edit",
    "content/entries/[id]/layout",
    "content/entries/[id]/versions",
    "content/types/[id]",
    "content/types/[id]/settings",
    "content/types/[id]/sale-rules",
    "content/types/fields/[id]/edit",
    "content/types/field-sets/[id]",
    "content/types/field-sets/[id]/edit",
    "content/links/redirects/[id]",
    "content/links/redirects/[id]/edit",
    "content/links/checks/[id]",
    "content/links/short/[id]",
    "content/links/short/[id]/edit",
    "commerce/campaigns/[id]/edit",
    "engagement/broadcasts/[id]",
    "engagement/broadcasts/[id]/edit",
    "engagement/ugc/[id]",
    "commerce/inventory/products/[entryId]",
    "commerce/inventory/products/[entryId]/units/[id]/edit",
    "commerce/inventory/units/[id]",
    "commerce/inventory/locations/[id]",
    "commerce/inventory/stocktakes/[id]",
    "commerce/inventory/stocktakes/[id]/count",
    "commerce/inventory/items/[serial]",
    "commerce/shipping/methods/[id]",
    "commerce/shipping/methods/[id]/edit",
    "commerce/shipping/zones/[id]/edit",
    "commerce/shipping/carriers/[id]",
    "commerce/shipping/gift-packaging/[id]/edit",
    "commerce/shipping/carriers/[id]/edit",
    "commerce/payment-methods/[id]",
    "content/collections/[id]",
    "commerce/membership-plans/[id]",
    "commerce/membership-plans/[id]/edit",
    "content/collections/[id]/edit",
    "commerce/payment-methods/[id]/edit",
    "commerce/customer-groups/[id]",
    "commerce/customer-groups/[id]/edit",
    "commerce/customer-groups/price-lists/[id]",
    "commerce/coupons/[id]",
    "commerce/coupons/[id]/edit",
    "commerce/tax/rates/[id]",
    "commerce/tax/rates/[id]/edit",
    "commerce/tax/zones/[id]",
    "data/reports/[key]",
    "data/reports/schedules/[id]",
    "data/reports/schedules/[id]/edit",
    "system/records/[targetType]/[targetId]",
    "data/export-destinations/[id]",
    "data/export-destinations/[id]/edit",
    "data/exports/jobs/[id]",
    "system/storage/migrations/[id]",
    "data/exports/schedules/[id]",
    "system/audit/visits/[visitId]",
    "data/imports/[key]",
    "data/imports/[key]/jobs/[id]",
  ].map((route) => ({
    file: `src/app/(admin)/${route}/page.tsx`,
    reason:
      "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
      "it on a fixture record and runs the same axe rules there.",
  })),
  ...[
    ["commerce/claims/raise/[order]", "claims"],
    ["commerce/coupons/promotions/[id]", "coupon-promotions"],
    ["commerce/coupons/promotions/[id]/edit", "coupon-promotions"],
    ["commerce/customer-groups/customers/[userId]", "customer-groups"],
    ["commerce/tax/customers/[userId]", "tax"],
    ["data/exports/download/[token]", "exports"],
  ].map(([route, test]) => ({
    file: `src/app/(admin)/${route}/page.tsx`,
    reason:
      "A dynamic segment has no address until an order, promotion, customer or file is chosen. " +
      `tests/screens/${test}.test.tsx draws it on a fixture record, with its states and actions.`,
  })),
  ...[
    "channels/[id]",
    "channels/[id]/edit",
    "events/[key]",
    "events/[key]/templates/[channelKind]",
    "reminders/[key]",
  ].map((page) => ({
    file: `src/app/(admin)/system/notifications/${page}/page.tsx`,
    reason:
      "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
      "it on a fixture record and runs the same axe rules there.",
  })),
  ...["", "/keys/new", "/groups/[groupId]/keys/[keyId]"].map((page) => ({
    file: `src/app/(admin)/content/spec-forms/[id]${page}/page.tsx`,
    reason:
      "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
      "it on a fixture record and runs the same axe rules there.",
  })),
  ...[
    "currencies/[code]",
    "currencies/[code]/edit",
    "divisions/[id]",
    "divisions/[id]/edit",
    "instance/queues/[queue]",
    "messages/[locale]/[key]",
    "documents/[key]",
    "documents/[key]/versions/new",
    "documents/[key]/versions/[version]",
    "upload-policies/[id]",
    "upload-policies/[id]/edit",
  ].map((page) => ({
    file: `src/app/(admin)/system/${page}/page.tsx`,
    reason:
      "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
      "it on a fixture record and runs the same axe rules there.",
  })),
  ...[
    "wallet-deposits/[id]",
    "wallet-top-up-products/[key]",
    "wallet-top-up-products/[key]/edit",
    "wallets/[id]",
  ].map((page) => ({
    file: `src/app/(admin)/commerce/${page}/page.tsx`,
    reason:
      "A dynamic segment has no address until a record is chosen. e2e/screens.spec.ts opens " +
      "it on a fixture record and runs the same axe rules there.",
  })),
];

/**
 * A finding on a **route**, known and not failed on.
 *
 * Separate from `SUPPRESSIONS` because the two answer different questions. That
 * one is about a component in isolation and names a catalogue entry; this one
 * is about a page, where the composition and the app chrome are the subject and
 * a catalogue entry is not a thing that can be named.
 */
export interface KnownRouteFinding {
  /** The URL, exactly as the sweep visits it. */
  route: string;
  /** The axe rule id. */
  rule: string;
  /** Why the tool is wrong. Mutually exclusive with `issue`. */
  reason?: string;
  /** Where the real defect is tracked. Mutually exclusive with `reason`. */
  issue?: string;
}

/**
 * A page-level finding the sweep cannot fix, recorded against its issue or
 * with a reason. An entry that stops firing fails the build, so an issue
 * removes its own lines when it lands — which is the whole reason these are
 * records rather than a switched-off rule.
 *
 * An earlier issue opened the list with eleven records against earlier issues, the day the
 * route sweep first ran `best-practice`, and both issues closed theirs.
 */
export const ROUTE_SUPPRESSIONS: KnownRouteFinding[] = [];

/**
 * A finding the tool makes about one *kind of node*, wherever it is drawn.
 *
 * A route record switches a rule off for a whole page, which here would be
 * every page with a list on it, and would hide whatever else the rule found
 * there. This names the node instead: only a finding on a node that `matches`
 * is passed over, and every other node the rule reports still fails. Not
 * counted for staleness per route, since it applies to any page that draws the
 * node; the catalogue sweep's own record for the component is what goes stale
 * if the component changes.
 */
export interface KnownNodeFinding {
  /** The axe rule id. */
  rule: string;
  /** Whether a reported node is this one, read from the markup axe reports. */
  matches: (html: string) => boolean;
  reason: string;
}

export const NODE_SUPPRESSIONS: KnownNodeFinding[] = [
  {
    // `DataTable`'s column resize handle, on every page list with column
    // preferences, and `SplitView`'s divider wherever a page draws one.
    rule: "focus-order-semantics",
    matches: (html) =>
      /^<[a-z]+\b[^>]*\brole="separator"/.test(html) && /^<[^>]*\baria-valuenow="/.test(html),
    reason: "A focusable separator that carries its value. " + FOCUSABLE_SEPARATOR,
  },
];
