/**
 * Per-block text direction, which is the part of RTL a `dir` on the container
 * cannot do.
 *
 * The container's direction settles the *chrome* — where the toolbar sits,
 * which way a list indents. It does not settle a document that has a Persian
 * paragraph followed by an English one, and that document is the normal case
 * here: a release note in Persian quoting an English error message, a product
 * description with a Latin model number in it. With one direction for the
 * whole editor, one of those two paragraphs is always wrong — punctuation
 * jumps to the far end of the line and the reader has to reconstruct it.
 *
 * So direction is an attribute on the block, `auto` by default, and `auto`
 * means *measured from the text* rather than guessed from the locale. A
 * paragraph typed in Persian gets `dir="rtl"` whatever the panel's language
 * is, and an operator can override it per block when the guess is wrong —
 * which it will be for a paragraph that begins with a number.
 *
 * The attribute is `dir`, which is HTML's own, so it survives serialisation
 * and means the same thing to whatever renders the content later. Nothing
 * about this is Tiptap-specific once it is out of the editor.
 */
import { Extension } from "@tiptap/core";

/** The blocks a direction is worth carrying on. A mark has no direction. */
const DIRECTIONAL_NODES = [
  "paragraph",
  "heading",
  "blockquote",
  "listItem",
  "tableCell",
  "tableHeader",
];

export type TextDirection = "ltr" | "rtl" | "auto";

/**
 * The first strongly-directional **letter** decides, which is what the Unicode
 * bidirectional algorithm's own "first strong" rule does — so the answer
 * agrees with what the browser would have done on its own rather than being a
 * second opinion that fights it.
 *
 * "Letter" is doing the work in that sentence. The first version of this used
 * hand-written code-point ranges and put the whole Arabic block on the
 * right-to-left side, which made `۱۲۳۴` right-to-left — and it is not: the
 * Persian digits are Unicode class EN, the Arabic-Indic ones AN, and the
 * decimal and percent signs AN and ET. None of them is *strong*. A number is
 * happy in either direction and takes the one around it, which is why "۱۲۳
 * تومان" and "1234" have to give different answers for the same reason.
 *
 * So it asks the property database instead of a range table: a character
 * counts only if it is Alphabetic, and then its script decides. Ranges rot as
 * Unicode grows; `\\p{Script=…}` does not.
 */
const RTL_SCRIPT =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;
const LTR_SCRIPT =
  /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Devanagari}\p{Script=Thai}\p{Script=Armenian}\p{Script=Georgian}]/u;
const ALPHABETIC = /\p{Alphabetic}/u;

export function detectDirection(text: string): "ltr" | "rtl" | null {
  for (const character of text) {
    // Digits and punctuation are neutral or weak: they take the direction
    // around them rather than setting it.
    if (!ALPHABETIC.test(character)) continue;
    if (RTL_SCRIPT.test(character)) return "rtl";
    if (LTR_SCRIPT.test(character)) return "ltr";
  }
  // Nothing strong in it — digits, punctuation, or empty. Inheriting is the
  // right answer: "۱۲۳" in a Persian document is Persian, and the container
  // already says so.
  return null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockDirection: {
      /** `auto` hands the block back to the first-strong rule. */
      setBlockDirection: (direction: TextDirection) => ReturnType;
    };
  }
}

/**
 * Not Tiptap's own `textDirection`, which core now registers on every editor and
 * which does another job: configured, it writes one direction on every node of
 * the document, and its `setTextDirection` writes `auto` as it is rather than
 * measuring the text. Sharing its name made Tiptap warn of a duplicate and left
 * which command ran to the order the extensions were listed in.
 */
export const BlockDirection = Extension.create({
  name: "blockDirection",

  addGlobalAttributes() {
    return [
      {
        types: DIRECTIONAL_NODES,
        attributes: {
          dir: {
            default: null,
            // Only written when it is decided. A `dir` on every paragraph
            // would be noise in the output and would override the container
            // for blocks that were happy inheriting it.
            renderHTML: (attributes) => (attributes.dir ? { dir: attributes.dir } : {}),
            parseHTML: (element) => element.getAttribute("dir"),
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setBlockDirection:
        (direction) =>
        ({ state, chain }) => {
          const { from, to } = state.selection;
          let command = chain();
          state.doc.nodesBetween(from, to, (node, position) => {
            if (!DIRECTIONAL_NODES.includes(node.type.name)) return;
            const resolved = direction === "auto" ? detectDirection(node.textContent) : direction;
            command = command.command(({ tr }) => {
              tr.setNodeAttribute(position, "dir", resolved);
              return true;
            });
          });
          return command.run();
        },
    };
  },
});
