"use client";

import { PanelCommandPalette } from "@/components/common/PanelCommandPalette";
import { useSidebar } from "@/context/SidebarProvider";
import AppHeader from "@/layout/AppHeader";
import AppSidebar from "@/layout/AppSidebar";
import Backdrop from "@/layout/Backdrop";
import BottomNav from "@/layout/BottomNav";
import { TourProvider, useRegisterHelp } from "@/components/ui/tour";
import { AppApiProvider } from "@/lib/api/react/AppApiProvider";
import { ConnectionBanner } from "@/components/ui/connection-banner";
import { useQueryClient } from "@tanstack/react-query";
import { MainContent } from "@/components/common/MainContent";
import { WorkspaceGate } from "@/components/common/WorkspaceGate";
import { WindowProvider } from "@/components/ui/window";
import { shellHelp } from "@/content/help/shell";
import React from "react";

/**
 * The fork's shell, and the one line that differs from the base's.
 *
 * The base wires `AppHeader` to a demo notification source, and says so in a
 * comment where it does it: the source lives in the route because `src/demo/`
 * is what a fork deletes, and a route is a fork's edit surface. This is that
 * edit, made.
 *
 * `AppHeader` names no source of its own — it takes one, or renders no bell,
 * which is also the right answer for a product whose backend has no inbox.
 * When this fork's does, pass it here.
 *
 * Everything else is the base's layout, and `tests/gates/fork-template.test.ts`
 * holds it there: this copy missed the sidebar-width token and the one
 * `<main>` before anything compared the two.
 */

/** The shell's own registration. Two steps, because the shell has two
 *  non-obvious things — a five-step tour would be documenting a design
 *  problem rather than solving one. */
function ShellHelp() {
  useRegisterHelp(shellHelp);
  return null;
}

/** The connection notice, with a refresh that asks the cache again for
 *  what is on screen — offered on reconnect, never done behind the operator. */
function ShellConnection() {
  const queryClient = useQueryClient();
  return (
    <ConnectionBanner className="mb-4" onRefresh={() => void queryClient.invalidateQueries()} />
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  // The content column is offset by exactly the sidebar's width, and both read
  // the same token — see `--sidebar-width` in globals.css for why that is a
  // token rather than two numbers that happen to agree.
  const mainContentMargin = isMobileOpen
    ? "ms-0"
    : isExpanded || isHovered
      ? "lg:ms-(--sidebar-width)"
      : "lg:ms-(--sidebar-width-collapsed)";

  return (
    // The palette wraps the whole shell, so ⌘K reaches it from any screen and
    // from inside anything a screen opened. A fork passes its own search and
    // its own actions here; the base has no product vocabulary to add.
    /* The shell mounts what a screen needs, which is what it was found to do
       not. `AppApiProvider` builds the client from `src/config/backend` and
       registers the field types; `WindowProvider` is here because
       `useWindowManager()` **throws at render** without it — a spike that
       opened a log in a window got a blank crash screen, and nothing in the
       types, the catalogue entry or the skills said a fork had to add it. */
    <AppApiProvider>
      <WindowProvider>
        <PanelCommandPalette>
          {/* Mounted once at the shell. A screen contributes content and anchors;
          wiring a tour per page means every page wires it slightly
          differently, and the fifth one forgets the dismissal handling. */}
          <TourProvider>
            <ShellHelp />
            <div className="min-h-screen xl:flex">
              {/* The scrim first, so the drawer paints over it. */}
              <Backdrop />
              <AppSidebar />
              {/* Main Content Area */}
              {/* `min-w-0` is load-bearing. A flex child defaults to `min-width: auto`,
          which lets it grow to fit its widest descendant — so a 1102px table
          pushed the whole column past the viewport and the *page* scrolled
          sideways instead of the table scrolling inside its own box. */}
              <div
                className={`min-w-0 flex-1 transition-all duration-300 ease-in-out print:ms-0! print:transition-none ${mainContentMargin}`}
              >
                {/* Header */}
                <AppHeader />
                {/* Page Content */}
                {/* `print:ms-0!` above is important on purpose: `lg:ms-*`
                    is emitted after `print:`, at the same specificity, so
                    without it a printed page kept the sidebar's offset. And
                    `print:transition-none`, or the margin animates towards 0
                    and a page printed at once catches it on the way. */}
                {/* Bottom padding below `lg` so the bar never covers the last row of
            content, plus the safe-area inset it also sits above — and from
            `lg` up, the minimised-windows tray's height, which is zero
            until a window is minimised. */}
                {/* The page's one `<main>`: the skip link's target, and
                    what stops every screen's own `<header>` being read as a
                    second page banner. */}
                <MainContent className="mx-auto max-w-(--breakpoint-2xl) p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:p-6 lg:pb-[calc(var(--spacing)*6+var(--window-tray-height))] print:max-w-none print:p-0">
                  <ShellConnection />
                  <WorkspaceGate>{children}</WorkspaceGate>
                </MainContent>
              </div>
              <BottomNav />
            </div>
          </TourProvider>
        </PanelCommandPalette>
      </WindowProvider>
    </AppApiProvider>
  );
}
