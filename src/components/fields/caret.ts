"use client";

import * as React from "react";

/**
 * Text put in at the caret of an input or a textarea, with the caret left
 * after it.
 *
 * The selection is read when the item is chosen: a text field keeps its
 * selection while focus is in the menu, so what was selected is replaced, as
 * typing would replace it.
 */
export function useInsertAtCaret<T extends HTMLInputElement | HTMLTextAreaElement>(
  value: string,
  onChange: (next: string) => void,
): [React.RefObject<T | null>, (text: string) => void] {
  const ref = React.useRef<T>(null);
  const caret = React.useRef<number | null>(null);

  React.useLayoutEffect(() => {
    const node = ref.current;
    if (caret.current === null || !node) return;
    node.focus();
    node.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  const insert = (text: string) => {
    const node = ref.current;
    const start = node?.selectionStart ?? value.length;
    const end = node?.selectionEnd ?? value.length;
    caret.current = start + text.length;
    onChange(value.slice(0, start) + text + value.slice(end));
  };

  return [ref, insert];
}
