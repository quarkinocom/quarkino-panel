import * as React from "react";

import { MAIN_CONTENT_ID } from "@/components/common/MainContent";

/**
 * Keep a focused control in `<main>` out from under the sticky header and the
 * bottom bar (WCAG 2.2's 2.4.11).
 *
 * `scroll-padding` on the page says how much of the view the chrome covers,
 * and `scrollIntoView` honours it. The browser's own scroll on focus does
 * not, reliably — measured in Chromium, a control tabbed onto 20px above the
 * bottom of a phone viewport stayed where it was, 30px of it under the bar,
 * and one 40 to 55px from the top stayed partly under a 59px header. Its rule
 * is "scroll if the control is outside the viewport", and a control under the
 * chrome is inside the viewport.
 *
 * So after the browser has done whatever it does, this checks the control
 * against the same padding and, only if it is still covered, scrolls it the
 * shortest distance clear. After, not instead: a control the browser has just
 * centred is left centred. Only in `<main>`, because a menu item or a dialog
 * field is on a layer above the chrome and a control in the header or the bar
 * *is* the chrome.
 */
export function useFocusClearance() {
  React.useEffect(() => {
    let frame = 0;
    const onFocus = (event: FocusEvent) => {
      const control = event.target;
      if (!(control instanceof Element) || !control.closest(`#${MAIN_CONTENT_ID}`)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== control) return;
        const root = getComputedStyle(document.documentElement);
        const top = parseFloat(root.scrollPaddingTop) || 0;
        const bottom = parseFloat(root.scrollPaddingBottom) || 0;
        const box = control.getBoundingClientRect();
        if (box.top < top || box.bottom > window.innerHeight - bottom) {
          control.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      });
    };
    document.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", onFocus);
    };
  }, []);
}
