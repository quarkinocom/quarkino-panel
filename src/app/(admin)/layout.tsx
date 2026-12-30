"use client";

import { PanelCommandPalette } from "@/components/common/PanelCommandPalette";
import { useSidebar } from "@/context/SidebarProvider";
import AppHeader from "@/layout/AppHeader";
import AppSidebar from "@/layout/AppSidebar";
import BottomNav from "@/layout/BottomNav";
import { ShellNavigation } from "@/layout/ShellNavigation";
import { TourProvider, useRegisterHelp } from "@/components/ui/tour";
import { AppApiProvider } from "@/lib/api/react/AppApiProvider";
import { useSession } from "@/lib/api/react/SessionProvider";
import { useInbox } from "@/lib/api/react/shell";
import { ConnectionBanner } from "@/components/ui/connection-banner";
import { useQueryClient } from "@tanstack/react-query";
import { MainContent } from "@/components/common/MainContent";
import { WorkspaceGate } from "@/components/common/WorkspaceGate";
import { WindowProvider } from "@/components/ui/window";
import { shellHelp } from "@/content/help/shell";
import { cn } from "@/lib/cn";
import { useAgentPresence } from "@/screens/helpdesk/useAgentPresence";
import React from "react";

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

/** The chrome around a page, and the page. */
function Shell({ children }: { children: React.ReactNode }) {
  const { isExpanded } = useSidebar();
  const source = useInbox();
  // Nobody signed in has no inbox, and then there is no bell.
  const inbox = useSession().session ? source : undefined;
  const presence = useAgentPresence();

  return (
    <div className="min-h-screen">
      <AppSidebar />
      {/* Offset by exactly the sidebar's width, through the token both read.

          `min-w-0` is load-bearing: without it a wide table pushes the whole
          column past the viewport instead of scrolling inside its own box.

          `print:ms-0!` is important on purpose: `lg:ms-*` is emitted after
          `print:` at the same specificity, so a printed page would keep the
          offset. And no transition, or a page printed at once catches the
          margin on its way to 0. */}
      <div
        className={cn(
          "min-w-0 transition-all duration-200 print:ms-0! print:transition-none",
          isExpanded ? "lg:ms-(--sidebar-width)" : "lg:ms-(--sidebar-width-collapsed)",
        )}
      >
        <AppHeader notifications={inbox} presence={presence} />
        {/* The page's one `<main>`. Below `lg` its foot clears the bottom bar
            and the inset the bar sits above; from `lg` up, the minimised
            windows' tray, whose height is zero until there is one. */}
        <MainContent className="mx-auto max-w-(--breakpoint-2xl) p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:p-6 lg:pb-[calc(var(--spacing)*6+var(--window-tray-height))] print:max-w-none print:p-0">
          <ShellConnection />
          <WorkspaceGate>{children}</WorkspaceGate>
        </MainContent>
      </div>
      <BottomNav notifications={inbox} />
    </div>
  );
}

/**
 * What every screen stands on. The order is the point: the menu needs the
 * client, and the palette and the chrome need the menu.
 *
 * `WindowProvider` is here because `useWindowManager()` throws without it, and
 * the tour is mounted once so that a screen only contributes anchors and words.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppApiProvider>
      <ShellNavigation>
        <WindowProvider>
          <PanelCommandPalette>
            <TourProvider>
              <ShellHelp />
              <Shell>{children}</Shell>
            </TourProvider>
          </PanelCommandPalette>
        </WindowProvider>
      </ShellNavigation>
    </AppApiProvider>
  );
}
