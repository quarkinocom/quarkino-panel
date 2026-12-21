"use client";
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

interface SidebarContextType {
  /** The whole sidebar, rather than the rail of icons. */
  isExpanded: boolean;
  toggleSidebar: () => void;
}

/**
 * The sidebar's element id, for its own toggle's `aria-controls`.
 * One constant rather than a string written at both ends.
 */
export const SIDEBAR_ID = "app-sidebar";

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }
  return context;
};

/**
 * Whether the desktop sidebar is whole or a rail.
 *
 * From `lg` up only. Below it there is no sidebar: the bottom bar and its menu
 * are the navigation, and nothing here applies to them.
 */
export const SidebarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const toggleSidebar = useCallback(() => setIsExpanded((prev) => !prev), []);
  const value = useMemo(() => ({ isExpanded, toggleSidebar }), [isExpanded, toggleSidebar]);

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
};
