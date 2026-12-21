"use client";

import * as React from "react";

import { sheetDismissed } from "@/components/ui/sheet-dismiss";

/**
 * The bar on top of a dialog while a phone draws it as a bottom sheet, and
 * the thing that drags it shut.
 *
 * `Sheet` drags through the motion library; a dialog is a plain element that
 * is only a sheet below `md`, so this follows the pointer itself. It writes
 * `transform`, and the exit animates `translate`, so a dialog let go halfway
 * leaves from where the finger left it.
 *
 * Decoration to assistive technology, for the reason `SheetHandle` gives:
 * Escape, the close button and the backdrop already do this.
 */
export function DialogHandle({ onDismiss }: { onDismiss: () => void }) {
  const drag = React.useRef<{ y: number; at: number; panel: HTMLElement } | null>(null);

  const move = (event: React.PointerEvent) => {
    const from = drag.current;
    if (!from) return;
    from.panel.style.transform = `translateY(${Math.max(0, event.clientY - from.y)}px)`;
  };

  const end = (event: React.PointerEvent, cancelled = false) => {
    const from = drag.current;
    drag.current = null;
    if (!from) return;
    const y = event.clientY - from.y;
    const seconds = Math.max(event.timeStamp - from.at, 1) / 1000;
    const dismissed =
      !cancelled &&
      sheetDismissed({
        side: "bottom",
        rtl: false,
        offset: { x: 0, y },
        velocity: { x: 0, y: y / seconds },
        extent: from.panel.getBoundingClientRect().height,
      });
    if (dismissed) onDismiss();
    // Back in place unless the dialog is on its way out: a caller may refuse
    // to close, and a refused dialog must not stay where it was dragged.
    requestAnimationFrame(() => {
      if (from.panel.dataset.state !== "closed") from.panel.style.transform = "";
    });
  };

  return (
    <span
      aria-hidden="true"
      data-dialog-handle=""
      onPointerDown={(event) => {
        const panel = event.currentTarget.parentElement;
        if (!panel) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        drag.current = { y: event.clientY, at: event.timeStamp, panel };
      }}
      onPointerMove={move}
      onPointerUp={(event) => end(event)}
      onPointerCancel={(event) => end(event, true)}
      // As tall as the space above the title and no taller, so it never lies
      // over something a dialog draws there.
      className="absolute inset-x-0 top-0 mx-auto flex h-6 w-24 cursor-grab touch-none items-center justify-center active:cursor-grabbing md:hidden"
    >
      <span className="bg-border-strong rounded-chip h-1 w-10" />
    </span>
  );
}
