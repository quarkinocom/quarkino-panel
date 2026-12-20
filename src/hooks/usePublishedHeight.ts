import * as React from "react";

/**
 * Publish an element's rendered height as a custom property on `<html>`.
 *
 * For the chrome the rest of the page has to stay clear of — the sticky
 * header and the bottom bar. Their height is an outcome of the density,
 * the coarse-pointer floor, the breakpoint and whatever the element happens to
 * be showing, so a declared constant would agree with it only by coincidence;
 * this writes down what the browser actually laid out, every time it changes.
 *
 * A callback ref, so the observer lives exactly as long as the element. The
 * property is removed when the element goes, which is what lets a page without
 * the header — sign-in — fall back to the stylesheet's value instead of
 * keeping the last one some other page published. An element hidden with
 * `display: none` measures zero, which is the right answer for a bar that only
 * exists below `lg`.
 */
export function usePublishedHeight(property: `--${string}`): React.RefCallback<HTMLElement> {
  return React.useCallback(
    (node: HTMLElement | null) => {
      if (!node || typeof ResizeObserver === "undefined") return;
      const root = document.documentElement;
      const publish = () =>
        root.style.setProperty(property, `${node.getBoundingClientRect().height}px`);
      publish();
      const observer = new ResizeObserver(publish);
      observer.observe(node);
      return () => {
        observer.disconnect();
        root.style.removeProperty(property);
      };
    },
    [property],
  );
}
