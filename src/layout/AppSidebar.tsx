"use client";
import React, { useCallback, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import BrandLogo from "@/components/common/BrandLogo";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DisclosureMarker } from "@/components/ui/disclosure-parts";
import { usePathname } from "next/navigation";
import { SIDEBAR_ID, useSidebar } from "../context/SidebarProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Ellipsis } from "lucide-react";
import { navSections } from "@/config/navigation";
import { formatNumber } from "@/lib/format";
import {
  navLabel,
  navSectionTitle,
  type NavEntry,
  type NavSection,
} from "@/lib/navigation/registry";
import { useNavigation } from "@/lib/navigation/NavigationProvider";
import { TourAnchor } from "@/components/ui/tour";
import { SHELL_ANCHORS } from "@/content/help/shell";

type SubmenuKey = {
  type: string;
  index: number;
};

/**
 * A navigation entry's live count.
 *
 * The digits are drawn and hidden from the accessibility tree, and the name
 * gets a sentence instead: a bare "5" at the end of a link says a number and
 * not what it counts. The spec calls it only a "live count", so the sentence
 * says items rather than inventing a noun the base cannot know. The drawn
 * digits are inside the spoken ones, so label-in-name still holds for voice
 * control.
 */
function NavBadge({ count, active, shown }: { count: number; active: boolean; shown: boolean }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  return (
    <>
      {shown && (
        <span
          aria-hidden="true"
          className={`ms-auto ${
            active ? "menu-dropdown-badge-active" : "menu-dropdown-badge-inactive"
          } menu-dropdown-badge tabular-nums`}
        >
          {formatNumber(count, { locale })}
        </span>
      )}
      {/* The space is load-bearing: the label and this are inline, and an
          accessible name joins inline text with nothing between — measured,
          "Inbox5 items". */}{" "}
      <span className="sr-only">{t("badge-count", { count })}</span>
    </>
  );
}

const findSubmenuForPath = (sections: NavSection[], pathname: string): SubmenuKey | null => {
  for (const { key: type, items } of sections) {
    const index = items.findIndex((nav) =>
      nav.items?.some((subItem: NavEntry) => subItem.path === pathname),
    );
    if (index !== -1) return { type, index };
  }
  return null;
};

const AppSidebar: React.FC = () => {
  const t = useTranslations("nav");
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, toggleMobileSidebar } = useSidebar();
  const pathname = usePathname();
  // From the provider where a fork mounted one, and from the manifest where it
  // has not — which is the base itself, and every fork before it wires one.
  const sections = useNavigation(navSections);
  // Whether the labels are drawn. When they are not — the collapsed rail — each
  // one is still *there*, visually hidden, because an icon is not a name and a
  // tooltip is not one either.
  const showLabels = isExpanded || isHovered || isMobileOpen;
  const docked = useMediaQuery("(min-width: 64rem)");
  const drawerOpen = !docked && isMobileOpen;
  const asideRef = React.useRef<HTMLElement>(null);

  /**
   * The drawer takes focus when it opens and gives it back when it closes.
   *
   * Below `lg` the sidebar is a drawer over the page, opened from the header's
   * toggle, and a keyboard user who opens it should be in it — otherwise the
   * next Tab walks on through the page underneath the scrim. On close, focus
   * goes back to the toggle it came from, which is where the user left off.
   * Only on a change, never on mount: a page load must not move focus.
   */
  const wasOpen = React.useRef(drawerOpen);
  React.useEffect(() => {
    if (wasOpen.current === drawerOpen) return;
    wasOpen.current = drawerOpen;
    if (!drawerOpen) {
      if (asideRef.current?.contains(document.activeElement)) {
        document.querySelector<HTMLElement>(`[aria-controls="${SIDEBAR_ID}"]`)?.focus();
      }
      return;
    }
    // Synchronous, which depends on the open drawer not transitioning its
    // `visibility` — see the class below.
    asideRef.current?.querySelector<HTMLElement>("a[href], button:not([disabled])")?.focus();
  }, [drawerOpen]);

  // Escape shuts it, as it shuts every other layer over the page.
  React.useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) toggleMobileSidebar();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, toggleMobileSidebar]);

  const renderMenuItems = (navItems: NavEntry[], menuType: string) => (
    <ul className="flex flex-col gap-4">
      {navItems.map((nav, index) => (
        <li key={nav.key}>
          {nav.items ? (
            <Collapsible
              // Open only while the labels are drawn: the rail has nowhere to
              // put a submenu, and a trigger that says `expanded` over nothing
              // is a claim about something that is not on screen.
              open={showLabels && openSubmenu?.type === menuType && openSubmenu?.index === index}
              onOpenChange={() => handleSubmenuToggle(index, menuType)}
            >
              <CollapsibleTrigger
                className={`menu-item group ${
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? "menu-item-active"
                    : "menu-item-inactive"
                } cursor-pointer ${
                  !isExpanded && !isHovered ? "lg:justify-center" : "lg:justify-start"
                }`}
              >
                <span
                  aria-hidden="true"
                  /* `[&_svg]:size-6` and not the icon's own 24px: every lucide
                     glyph carries `width="24" height="24"` in its markup, so
                     an icon dropped into a slot that does not size it keeps a
                     fixed pixel size and stops following `--app-density`.
                     `BottomNav` already sizes its own; this nav was the one that
                     forgot, and it is 90 of the 118 icons in the panel that did
                     not move. 6 is 24px at density 1, so nothing changes size
                     until the density does. */
                  className={`[&_svg]:size-6 ${
                    openSubmenu?.type === menuType && openSubmenu?.index === index
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive"
                  }`}
                >
                  {nav.icon}
                </span>
                <span className={showLabels ? "menu-item-text" : "sr-only"}>
                  {navLabel(nav, t)}
                </span>
                {showLabels && (
                  <DisclosureMarker className="[[data-state=open]_&]:text-primary-strong ms-auto size-5" />
                )}
              </CollapsibleTrigger>
              {/* Always rendered, because the trigger's `aria-controls` names
                  it: a content element that exists only while the labels are
                  drawn left 32 references to nothing at a phone width. */}
              <CollapsibleContent>
                <ul className="ms-9 mt-2 space-y-1">
                  {nav.items.map((subItem) => (
                    <li key={subItem.key}>
                      <Link
                        href={subItem.path ?? "#"}
                        aria-current={isActive(subItem.path ?? "") ? "page" : undefined}
                        className={`menu-dropdown-item ${
                          isActive(subItem.path ?? "")
                            ? "menu-dropdown-item-active"
                            : "menu-dropdown-item-inactive"
                        }`}
                      >
                        {navLabel(subItem, t)}
                        {/* A live count, and it arrives *with* the tree —
                              Quarkino puts `badge` inside the navigation
                              response, so refreshing every badge in the
                              sidebar is one request rather than one per item.
                              This replaced the template's `new` and `pro`
                              ribbons, which were vocabulary from a marketing
                              theme and told an operator nothing. */}
                        {subItem.badge !== undefined && (
                          <NavBadge
                            count={subItem.badge}
                            active={isActive(subItem.path ?? "")}
                            shown
                          />
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          ) : (
            nav.path && (
              <Link
                href={nav.path}
                // Which page this is, for a screen reader: the colour says it
                // to everybody else. `BottomNav` has always said it; the
                // sidebar, which is the navigation on every wide screen, did
                // not.
                aria-current={isActive(nav.path) ? "page" : undefined}
                className={`menu-item group ${
                  isActive(nav.path) ? "menu-item-active" : "menu-item-inactive"
                }`}
              >
                <span
                  aria-hidden="true"
                  /* Sized for the reason above: the glyph's own 24px does not
                     follow the density. */
                  className={`[&_svg]:size-6 ${
                    isActive(nav.path) ? "menu-item-icon-active" : "menu-item-icon-inactive"
                  }`}
                >
                  {nav.icon}
                </span>
                <span className={showLabels ? "menu-item-text" : "sr-only"}>
                  {navLabel(nav, t)}
                </span>
                {/* A top-level entry's count, which the registry has always
                    carried and this link used to drop. On the rail the
                    number is not drawn — there is no room beside a 24px glyph —
                    and it stays in the link's name. */}
                {nav.badge !== undefined && (
                  <NavBadge count={nav.badge} active={isActive(nav.path)} shown={showLabels} />
                )}
              </Link>
            )
          )}
        </li>
      ))}
    </ul>
  );

  // Which submenu the current route lives in. Derived on render rather than
  // written into state from an effect, which triggered a cascading re-render
  // on every navigation.
  const routeSubmenu = findSubmenuForPath(sections, pathname);

  // A click opens or closes a submenu against that default, but only until the
  // route changes -- then the route decides again.
  const [submenuOverride, setSubmenuOverride] = useState<{
    pathname: string;
    value: SubmenuKey | null;
  } | null>(null);

  const openSubmenu = submenuOverride?.pathname === pathname ? submenuOverride.value : routeSubmenu;

  const isActive = useCallback((path: string) => path === pathname, [pathname]);

  const handleSubmenuToggle = (index: number, menuType: string) => {
    const isAlreadyOpen = openSubmenu?.type === menuType && openSubmenu.index === index;
    setSubmenuOverride({
      pathname,
      value: isAlreadyOpen ? null : { type: menuType, index },
    });
  };

  return (
    <aside
      ref={asideRef}
      id={SIDEBAR_ID}
      /* `top-0 bottom-0` and the margins rather than `h-screen`. Below `lg` the
         drawer starts under the header, and a full-screen height from there
         ran a header's height past the bottom of the viewport — behind the
         bottom bar too — so the last items of a long tree could not be
         scrolled into view. The margins take both bars out of its box. */
      className={`z-chrome border-border bg-sidebar text-foreground fixed start-0 top-0 bottom-0 mt-(--header-height) mb-(--bottom-nav-height) flex flex-col border-e px-5 transition-all duration-300 ease-in-out lg:mt-0 print:hidden ${
        isExpanded || isMobileOpen
          ? "w-(--sidebar-width)"
          : isHovered
            ? "w-(--sidebar-width)"
            : "w-(--sidebar-width-collapsed)"
      } ${
        isMobileOpen
          ? /* Only the transform animates on the way in. A transition takes
               the *new* style's property list, so the way out keeps
               `transition-all` and stays visible until it has slid off — and
               the way in must not transition `visibility`, because a
               transition from `hidden` is still `hidden` at its first instant.
               That instant is when the focus above moves, and `focus()` on a
               hidden element does nothing and says nothing: measured, the
               drawer opened with focus left on the toggle behind it. */
            "translate-x-0 max-lg:transition-transform"
          : // Scoped to below lg rather than overridden at lg: the rtl: variant
            // wins over lg: in the cascade, so an unscoped rtl:translate-x-full
            // keeps the sidebar off-screen on desktop in a right-to-left layout.
            // `invisible` with it: off-screen is not absent. A closed
            // drawer was still ten Tab stops and a tree of unnamed controls
            // before the page, on every admin route. Visibility rather than
            // `inert`, because it is decided by CSS at the same breakpoint as
            // the transform — right on the server's first paint, with nothing
            // to hydrate — and `transition-all` holds it visible until the
            // slide out has finished.
            "max-lg:invisible max-lg:-translate-x-full max-lg:rtl:translate-x-full"
      }`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      // The rail opens for a keyboard the way it opens for a pointer: a Tab
      // into the collapsed rail draws the labels, so the submenus a label
      // discloses are reachable without a mouse.
      // A drawer shuts once it has done its job: a link followed from it
      // navigated, and a drawer left open covers the page it navigated to.
      // Delegated, so every link in the tree — the logo, an item, a submenu
      // item — does it without each one being told.
      onClick={(event) => {
        if (drawerOpen && (event.target as Element).closest("a[href]")) toggleMobileSidebar();
      }}
      onFocus={() => !isExpanded && setIsHovered(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsHovered(false);
      }}
    >
      <div
        className={`flex py-8 ${!isExpanded && !isHovered ? "lg:justify-center" : "justify-start"}`}
      >
        <Link
          href="/"
          className="rounded-control focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <BrandLogo markOnly={!showLabels} />
        </Link>
      </div>
      <div className="no-scrollbar flex flex-col overflow-y-auto duration-300 ease-linear">
        {/* The anchor is on the nav rather than on the aside, so the coach mark
            points at the tree rather than at the whole rail. */}
        <TourAnchor id={SHELL_ANCHORS.navigation}>
          <nav aria-label={t("sidebar")} className="mb-6">
            <div className="flex flex-col gap-4">
              {/* Every section the registry declares, rather than two hardcoded
                blocks — adding one is a registry edit, not a layout edit. */}
              {sections.map((section) => (
                <div key={section.key}>
                  <h2
                    // `text-foreground-subtle` (5.0:1) rather than a raw
                    // `text-gray-400`, which is **2.57:1** on white — barely
                    // half the AA bar, on the labels that tell an operator
                    // what the sections of the navigation are.
                    className={`text-foreground-subtle caps mb-4 flex text-xs leading-5 ${
                      !isExpanded && !isHovered ? "lg:justify-center" : "justify-start"
                    }`}
                  >
                    {/* The title is always the heading's text; the rail
                        draws dots in its place rather than an empty heading. */}
                    <span className={showLabels ? undefined : "sr-only"}>
                      {navSectionTitle(section, t)}
                    </span>
                    {!showLabels && <Ellipsis aria-hidden="true" />}
                  </h2>
                  {renderMenuItems(section.items, section.key)}
                </div>
              ))}
            </div>
          </nav>
        </TourAnchor>
      </div>
    </aside>
  );
};

export default AppSidebar;
