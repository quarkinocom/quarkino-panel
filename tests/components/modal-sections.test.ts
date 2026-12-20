/**
 * A dialog built out of sections says so.
 *
 * `ModalHeader`, `ModalBody` and `ModalFooter` are the parts of a `sections`
 * dialog: the header and footer are pinned and `ModalBody scroll` takes the
 * height between them. Handed to a `bare` dialog they still render, and look
 * nearly right — but `bare` wraps its children in one scroller of its own, so
 * the header and footer scroll away with the content and the body's scroller
 * sits inside another one.
 *
 * Five callers did exactly that, one of them in the base (`widget-settings`),
 * and nothing could see it until each scroller was made a named region: the
 * sweep then found two "Content" landmarks inside one dialog on `/calendar`
 * and `/profile`. This reads source text, because the two layouts differ in
 * geometry that jsdom never lays out.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readSourceFiles } from "../support/files.ts";

const PART = /<Modal(?:Header|Body|Footer|Media)\b/;
const OPEN = /<Modal(?=[\s>])/g;

/**
 * Each `<Modal …>…</Modal>` in a file: its opening tag and its children.
 *
 * The tag is read with braces balanced, because an attribute is an expression
 * and `onClose={() => …}` holds a `>` that is not the end of the tag. Per
 * dialog rather than per file, because a file may draw a `bare` dialog on
 * purpose beside a `sections` one — the catalogue cell does.
 */
function dialogs(source: string): { tag: string; children: string }[] {
  const found: { tag: string; children: string }[] = [];
  for (const match of source.matchAll(OPEN)) {
    let depth = 0;
    let end = match.index;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      else if (char === ">" && depth === 0) break;
    }
    const close = source.indexOf("</Modal>", end);
    found.push({
      tag: source.slice(match.index, end + 1),
      children: close === -1 ? "" : source.slice(end + 1, close),
    });
  }
  return found;
}

test("every dialog assembled from ModalHeader, ModalBody or ModalFooter is a sections dialog", () => {
  const offenders: string[] = [];
  let reached = 0;

  for (const { path, source } of readSourceFiles(["src"], [".tsx"])) {
    if (path.endsWith("components/ui/modal.tsx")) continue;
    for (const { tag, children } of dialogs(source)) {
      if (!PART.test(children)) continue;
      reached += 1;
      if (!/\blayout="sections"/.test(tag)) offenders.push(path);
    }
  }

  // The scan has to have reached the callers it exists for, or it proves nothing.
  assert.ok(
    reached >= 5,
    `only ${reached} dialogs are built from parts — the scan stopped reaching`,
  );
  assert.deepEqual(
    offenders,
    [],
    `These dialogs are built from sections and do not declare layout="sections",\n` +
      `so their header and footer scroll away inside a bare dialog's own scroller.`,
  );
});
