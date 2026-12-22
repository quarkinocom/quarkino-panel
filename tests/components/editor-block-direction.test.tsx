/**
 * The per-block direction in a real editor, beside the extensions Tiptap's core
 * registers on every one.
 *
 * Core now ships an extension called `textDirection` with a `setTextDirection`
 * command, and ours used both names: Tiptap warned of a duplicate, and which
 * command ran depended on the order the extensions were listed in. These hold
 * that ours stands apart and still measures `auto` from the text.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";

import { BlockDirection } from "../../src/components/ui/editor-direction.ts";

function editorWith(content: string) {
  const warned: string[] = [];
  const warn = console.warn;
  console.warn = (...parts: unknown[]) => warned.push(parts.map(String).join(" "));
  try {
    const editor = new Editor({ extensions: [StarterKit, BlockDirection], content });
    return { editor, warned };
  } finally {
    console.warn = warn;
  }
}

test("the direction extension shares no name with Tiptap's own", () => {
  const { editor, warned } = editorWith("<p>سلام</p>");
  assert.deepEqual(
    warned.filter((line) => /duplicate/i.test(line)),
    [],
  );
  const names = editor.extensionManager.extensions.map((extension) => extension.name);
  assert.equal(new Set(names).size, names.length);
  editor.destroy();
});

test("auto is measured from the text, and a set direction is written as it is", () => {
  const { editor } = editorWith("<p>سلام دنیا</p><p>Hello</p>");
  editor.chain().selectAll().setBlockDirection("auto").run();
  assert.equal(editor.getHTML(), '<p dir="rtl">سلام دنیا</p><p dir="ltr">Hello</p>');
  editor.chain().selectAll().setBlockDirection("ltr").run();
  assert.equal(editor.getHTML(), '<p dir="ltr">سلام دنیا</p><p dir="ltr">Hello</p>');
  editor.destroy();
});

test("a block nobody set carries no direction of its own", () => {
  const { editor } = editorWith("<p>سلام</p>");
  assert.equal(editor.getHTML(), "<p>سلام</p>");
  editor.destroy();
});
