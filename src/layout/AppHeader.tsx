"use client";
import { Ellipsis, Menu, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import LocaleSwitcher from "@/components/common/LocaleSwitcher";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { NotificationCentre, type NotificationSource } from "@/components/ui/notification-centre";
import UserDropdown from "@/components/header/UserDropdown";
import { useCommandPalette } from "@/components/ui/command-palette";
import { Kbd } from "@/components/ui/kbd";
import { useChord } from "@/hooks/useChord";
import { HelpPanel } from "@/components/ui/help-panel";
import { TourAnchor } from "@/components/ui/tour";
import { SHELL_ANCHORS } from "@/content/help/shell";
import { SIDEBAR_ID, useSidebar } from "@/context/SidebarProvider";
import Link from "next/link";
import BrandLogo from "@/components/common/BrandLogo";
import React, { useState } from "react";
import { usePublishedHeight } from "@/hooks/usePublishedHeight";
import { useFocusClearance } from "@/hooks/useFocusClearance";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Button } from "@/components/ui/button";
import { WorkspaceSwitcher } from "@/components/ui/workspace-switcher";
import { currentOf } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

/**
 * The panel's header.
 *
 * `notifications` is a prop rather than something the header constructs,
 * because whether a bell exists at all is a property of the backend, and a bell
 * that never has anything behind it teaches an operator to stop looking at
 * bells.
 */
/** The switcher, wired to the workspace the shell is in. Absent below two. */
function HeaderWorkspaceSwitcher({ className }: { className?: string }) {
  const { workspaces, state, select } = useWorkspace();
  return (
    <WorkspaceSwitcher
      workspaces={workspaces}
      current={currentOf(state)}
      onSelect={select}
      className={className}
    />
  );
}

const AppHeader: React.FC<{ notifications?: NotificationSource }> = ({ notifications }) => {
  const t = useTranslations("appheader");
  const tPalette = useTranslations("palette");
  // Null where a fork has not mounted the provider: the buttons below still
  // render and do nothing rather than the header crashing.
  const palette = useCommandPalette();
  const [isApplicationMenuOpen, setApplicationMenuOpen] = useState(false);
  const applicationMenuId = React.useId();

  const { isExpanded, isMobileOpen, toggleSidebar, toggleMobileSidebar } = useSidebar();
  // One button, two jobs: from `lg` up it collapses the docked sidebar to its
  // icons, below `lg` it opens the drawer. `aria-expanded` has to report
  // whichever of the two it will change, so it reads the same
  // breakpoint the click does. `false` on the server, like every media query
  // here — the drawer is closed on first paint, so that is also the truth.
  const docked = useMediaQuery("(min-width: 64rem)");

  const handleToggle = () => {
    if (docked) {
      toggleSidebar();
    } else {
      toggleMobileSidebar();
    }
  };

  const toggleApplicationMenu = () => {
    setApplicationMenuOpen(!isApplicationMenuOpen);
  };
  /**
   * The palette's chord, drawn and announced for the platform it is on.
   *
   * `Mod` rather than `Ctrl`, because `Ctrl` is not what a Mac presses and a
   * declaration that names one platform is a promise broken on the other. The
   * resolving — including that a Mac chord is set solid, so `Kbd` draws it as
   * one key — is `src/lib/chords.ts`, and it is shared with the editor
   * toolbar rather than written twice.
   */
  const shortcut = useChord("Mod+K");
  // Everything that must stay clear of this bar reads its height — the page's
  // `scroll-padding-top`, and the sidebar's offset below it on a phone.
  const publishHeight = usePublishedHeight("--header-height");
  // And a control focused under it — or under the bottom bar — is moved clear.
  useFocusClearance();

  return (
    // `z-chrome`, where `window-manager`'s table puts the header, and not the
    // `z-modal` it had. That was a mechanical carry-over from the
    // template's `z-99999` — the highest named band — and it put the header
    // above the whole window band (100–899): a maximised window's title bar,
    // and a phone's full-screen window's switcher, were painted under it and
    // a click on them landed on the header. What the header does need to beat
    // is the phone drawer's scrim, which is also `z-chrome` and earlier in the
    // document, so the header still paints over it.
    <header
      ref={publishHeight}
      data-app-header=""
      className="z-chrome border-border bg-surface sticky top-0 flex w-full lg:border-b print:hidden"
    >
      <div className="flex grow flex-col items-center justify-between lg:flex-row lg:px-4 xl:px-6">
        <div className="border-border flex w-full items-center justify-between gap-2 border-b px-3 py-3 sm:gap-4 lg:justify-normal lg:border-b-0 lg:px-0 lg:py-4">
          {/* `Button`, which is what these two were missing between them: a
              `type`, the panel's focus ring, the coarse-pointer floor and the
              tokens. The menu button had none of that and no name at all —
              "button", on every admin route, below `lg` where the sweep had
              never looked. */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:ring-border size-10 lg:size-11 lg:ring-1 lg:ring-inset"
            onClick={handleToggle}
            aria-label={t("toggle-sidebar")}
            aria-expanded={docked ? isExpanded : isMobileOpen}
            aria-controls={SIDEBAR_ID}
          >
            {isMobileOpen ? (
              <X aria-hidden="true" className="size-5" />
            ) : (
              <Menu aria-hidden="true" className="size-5" />
            )}
          </Button>

          <Link
            href="/"
            className="rounded-control focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden"
          >
            <BrandLogo />
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 lg:hidden"
            onClick={toggleApplicationMenu}
            aria-label={t("application-menu")}
            aria-expanded={isApplicationMenuOpen}
            aria-controls={applicationMenuId}
          >
            <Ellipsis aria-hidden="true" className="size-5" />
          </Button>

          {/* Where the operator is, beside the control that moves them and
              ahead of everything they might do there. Below `lg` the
              row has no room at 320px, so it moves into the application menu
              with the other controls that do not fit. */}
          <HeaderWorkspaceSwitcher className="hidden lg:flex" />

          {/* The palette's trigger, not a search box.
              What stood here was an input in a form with no handler, beside a
              ⌘K badge and a listener that focused it — a shortcut that appears
              to work and reaches a field that cannot search. A button says what
              it does, carries an accessible name, and is the tap target
              `operator-experience` asks for on a device with no ⌘K. */}
          <TourAnchor id={SHELL_ANCHORS.palette}>
            <button
              type="button"
              onClick={() => palette?.open()}
              /* Both, and deliberately not `shortcut.keyshortcuts`: the
                 palette binds `metaKey || ctrlKey` on every platform, so both
                 chords really do open it and `aria-keyshortcuts` takes a set.
                 The printed glyph is the one to reach for; the announced list
                 is everything that works. */
              aria-keyshortcuts="Control+K Meta+K"
              /* Three flex children rather than a text node between two
                 absolutely positioned ones. The old shape reserved room for
                 the glyph and the chord in the button's own padding — `ps-12
                 pe-14` — which is a number that has to be kept in step with
                 what is drawn on top of it by hand. It already was not: the
                 chord grew from a 56px pill to 68px of `Kbd`, and the reserved
                 56px left it standing 23px inside the content box, waiting for
                 a label long enough to run underneath. In flow nothing has to
                 agree with anything, and the label truncates against the chord
                 rather than sliding beneath it. */
              className="border-border bg-surface text-foreground-subtle hover:bg-surface-raised hover:border-border-strong focus-visible:outline-ring rounded-control hidden h-11 w-full items-center gap-3 border px-4 text-start text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 lg:flex xl:w-107.5"
            >
              <Search aria-hidden="true" className="text-foreground-subtle size-5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{t("search-or-type-command")}</span>
              {/* `Kbd`, not a styled span: what stood here was a bordered
                  pill containing two plain spans, so the one thing in the
                  header that is a key legend was not marked up as one. The
                  chord is `aria-hidden` because the button already carries
                  `aria-keyshortcuts`, which is the machine-readable half —
                  which is also why it can be dropped rather than shrunk.

                  It appears at `xl`, the width at which this button stops
                  being `w-full` and takes its own 430px. Below that the header
                  row is two `w-full` groups competing, and the chord is 68px
                  of that competition: in flow it pushed the row 63px past the
                  viewport at 1024 and the page scrolled sideways. The previous
                  markup hid the same 68px in a `pe-14` reservation and an
                  absolute position, which is not the row fitting — it is the
                  chord being excused from the row and then drawn over it. */}
              <Kbd aria-hidden="true" size="sm" className="hidden shrink-0 xl:inline-flex">
                {shortcut.printed}
              </Kbd>
            </button>
          </TourAnchor>

          {/* Below `lg` the row above is not rendered at all, so the palette
              would be reachable only by a shortcut a phone does not have. */}
          <TourAnchor id={SHELL_ANCHORS.palette}>
            <button
              type="button"
              onClick={() => palette?.open()}
              aria-label={tPalette("open")}
              className="text-foreground-subtle hover:bg-surface-raised focus-visible:outline-ring rounded-control flex h-11 w-11 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden"
            >
              <Search aria-hidden="true" className="size-5" />
            </button>
          </TourAnchor>
        </div>
        <div
          id={applicationMenuId}
          className={`${
            isApplicationMenuOpen ? "flex" : "hidden"
          } shadow-theme-md w-full items-center justify-between gap-4 px-5 py-4 lg:flex lg:justify-end lg:px-0 lg:shadow-none`}
        >
          <div className="2xsm:gap-3 flex min-w-0 items-center gap-2">
            <HeaderWorkspaceSwitcher className="lg:hidden" />
            {/* <!-- Dark Mode Toggler --> */}
            <LocaleSwitcher />
            <ThemeToggleButton />
            {/* <!-- Dark Mode Toggler --> */}

            <HelpPanel />
            <NotificationCentre source={notifications} />
            {/* <!-- Notification Menu Area --> */}
          </div>
          {/* <!-- User Area --> */}
          <UserDropdown />
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
