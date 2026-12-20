import { useSidebar } from "@/context/SidebarProvider";
import React from "react";

/**
 * The scrim behind the drawer, below `lg`.
 *
 * On the chrome's own layer and rendered *before* the sidebar, so the drawer
 * paints over it and the header — a layer up — stays above it. It sat on
 * `z-overlay` until recently, which is above both: the drawer was under its own
 * scrim, and the close button the header's toggle turns into was covered by
 * the thing it closes. A tap still worked, through the scrim; nothing a
 * keyboard does could.
 *
 * Only a pointer target. `aria-hidden`, because the toggle is the control that
 * closes the drawer and Escape is the key, and a second unnamed thing to click
 * is not something to announce.
 */
const Backdrop: React.FC = () => {
  const { isMobileOpen, toggleMobileSidebar } = useSidebar();

  if (!isMobileOpen) return null;

  return (
    <div
      aria-hidden="true"
      className="z-chrome bg-overlay fixed inset-0 lg:hidden print:hidden"
      onClick={toggleMobileSidebar}
    />
  );
};

export default Backdrop;
