"use client";

import * as React from "react";

/**
 * Text put in at the caret of an input or a textarea, with the caret left
 * after it.
 *
 * The selection is read when the item is chosen: a text field keeps its
 * selection while focus is in the menu, so what was selected is replaced, as
 * typing would replace it.
 *
 * **Focus goes back only once the menu has closed**, through `restore`, which
 * the menu calls in place of returning focus to its own button. Taken while
 * the menu is still open, focus would be contested with the menu's own focus
 * trap, which hands it back to the menu.
 */
export function useInsertAtCaret<T extends HTMLInputElement | HTMLTextAreaElement>(
  value: string,
  onChange: (next: string) => void,
): [React.RefObject<T | null>, (text: string) => void, () => void] {
  const ref = React.useRef<T>(null);
  const caret = React.useRef<number | null>(null);

  const insert = (text: string) => {
    const node = ref.current;
    const start = node?.selectionStart ?? value.length;
    const end = node?.selectionEnd ?? value.length;
    caret.current = start + text.length;
    onChange(value.slice(0, start) + text + value.slice(end));
  };

  const restore = () => {
    const node = ref.current;
    const at = caret.current;
    caret.current = null;
    if (!node) return;
    node.focus();
    if (at !== null) node.setSelectionRange(at, at);
  };

  // A tuple rather than an object: a function read off an object that also
  // holds a ref is, to the compiler's ref rule, a ref read during render.
  return [ref, insert, restore];
}
