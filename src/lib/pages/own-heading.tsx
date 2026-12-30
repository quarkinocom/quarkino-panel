"use client";
import * as React from "react";
import { createPortal } from "react-dom";

/**
 * What a view drawn by hand says about its own page's heading, once it knows:
 * the name of the record it shows in place of the config's title, the line
 * under it, and buttons beside the config's own.
 *
 * The heading is drawn above the view, so the view cannot draw into it
 * directly; it names itself here and the frame reads it.
 */
export interface OwnHeading {
  title?: string;
  subtitle?: string;
  /**
   * What the phone's top bar says, which is then the one header there: the page's
   * heading, its line and its buttons are left to the wider layouts.
   */
  phone?: string;
}

interface Slots {
  name(heading: OwnHeading | null): void;
  actions: HTMLElement | null;
  /** Beside the title: where the record a view shows has got to. */
  chips: HTMLElement | null;
}

const Context = React.createContext<Slots | null>(null);

/** Held by the frame of a view drawn by hand. */
export function useOwnHeadingSlots() {
  const [heading, setHeading] = React.useState<OwnHeading | null>(null);
  const [actions, setActions] = React.useState<HTMLElement | null>(null);
  const [chips, setChips] = React.useState<HTMLElement | null>(null);
  const slots = React.useMemo<Slots>(
    () => ({ name: setHeading, actions, chips }),
    [actions, chips],
  );
  return { heading, slots, actionsRef: setActions, chipsRef: setChips };
}

export function OwnHeadingProvider({
  slots,
  children,
}: {
  slots: Slots;
  children: React.ReactNode;
}) {
  return <Context.Provider value={slots}>{children}</Context.Provider>;
}

/**
 * Names the page a view drawn by hand is on, or only the line under its name.
 * Nothing, while it is still reading, leaves the config's own; leaving the page
 * takes them away.
 */
export function usePageHeading(title: string | null | undefined, subtitle?: string | null) {
  const slots = React.useContext(Context);
  const name = slots?.name;
  React.useEffect(() => {
    if (!name) return;
    name(
      title || subtitle ? { ...(title ? { title } : {}), ...(subtitle ? { subtitle } : {}) } : null,
    );
    return () => name(null);
  }, [name, title, subtitle]);
}

/** Names the page in the phone's top bar alone, where what is open is a page of its own. */
export function usePhoneHeading(phone: string | null | undefined) {
  const slots = React.useContext(Context);
  const name = slots?.name;
  React.useEffect(() => {
    if (!name || !phone) return;
    name({ phone });
    return () => name(null);
  }, [name, phone]);
}

/** Buttons a view drawn by hand puts in its page's header, after the config's own. */
export function PageHeaderActions({ children }: { children: React.ReactNode }) {
  const slots = React.useContext(Context);
  return slots?.actions ? createPortal(children, slots.actions) : null;
}

/** Chips a view drawn by hand puts beside its page's title, as a record page has them. */
export function PageHeaderChips({ children }: { children: React.ReactNode }) {
  const slots = React.useContext(Context);
  return slots?.chips ? createPortal(children, slots.chips) : null;
}
