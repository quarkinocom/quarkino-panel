/**
 * RICHTEXT, as a form draws it: the full editor, loaded on demand, with the
 * sanitiser on both sides of it.
 *
 * jsdom cannot type into ProseMirror — it has no layout and no real selection
 * — so what is typed here goes in through the toolbar, which is what an
 * operator presses, and through the editor's own commands, which is what a
 * keystroke turns into. Real typing is the browser lane's job.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import {
  FieldServicesProvider,
  type FieldServices,
} from "../../src/components/fields/services.tsx";
import { RichTextField } from "../../src/components/fields/RichTextField.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import type { MediaAsset } from "../../src/lib/media/policy.ts";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";

/**
 * What ProseMirror asks of a layout engine when it scrolls the caret into
 * view. jsdom has no layout, so the answers are empty rather than missing.
 */
const range = document.createRange().constructor.prototype as Record<string, unknown>;
range.getClientRects ??= () => [];
range.getBoundingClientRect ??= () => ({
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
});
(document as unknown as Record<string, unknown>).elementFromPoint ??= () => null;

interface Tiptap {
  commands: Record<string, (...args: unknown[]) => boolean>;
  getHTML: () => string;
}

const BODY: FieldMetadata = { key: "body", type: "RICHTEXT", label: "Body", required: true };

const PICTURE: MediaAsset = {
  id: "med_9",
  kind: "IMAGE",
  mimeType: "image/jpeg",
  sizeBytes: 1000,
  originalName: "harbour.jpg",
  url: "https://cdn.example.test/media/med_9",
  width: 1600,
  height: 900,
  altText: { en: "Boats in the harbour" },
  variants: {
    full: { url: "https://cdn.example.test/media/med_9/full", width: 1600, height: 900 },
    thumb: { url: "https://cdn.example.test/media/med_9/thumb", width: 200, height: 200 },
  },
};

function Harness({
  field = BODY,
  initial = "",
  disabled,
  services = {},
  seen,
}: {
  field?: FieldMetadata;
  initial?: string;
  disabled?: boolean;
  services?: FieldServices;
  seen: string[];
}) {
  const [value, setValue] = React.useState(initial);
  return (
    <FieldServicesProvider services={services}>
      <FormField label={field.label} required={field.required} readOnly={field.readOnly}>
        <RichTextField
          field={field}
          value={value}
          path={field.key}
          disabled={disabled}
          onBlur={() => {}}
          onChange={(next) => {
            seen.push(next);
            setValue(next);
          }}
        />
      </FormField>
    </FieldServicesProvider>
  );
}

/** The editor behind the textbox, as the browser would reach it from a keystroke. */
async function editorOf(name = "Body"): Promise<{ box: HTMLElement; editor: Tiptap }> {
  const box = await screen.findByRole("textbox", { name: new RegExp(`^${name}`) });
  const editor = (box as unknown as { editor?: Tiptap }).editor;
  assert.ok(editor, "the editable region carries its editor");
  return { box, editor };
}

const last = (seen: readonly string[]) => seen[seen.length - 1] ?? "";

test("the editor loads when the field mounts, and is named by the field's label", async () => {
  const seen: string[] = [];
  const view = renderPanel(<Harness seen={seen} />);
  // A placeholder of the editor's shape first, so the page does not jump.
  assert.ok(view.container.querySelector("[data-slot='editor-skeleton']"));
  const { box } = await editorOf();
  assert.equal(box.getAttribute("aria-multiline"), "true");
  assert.ok(screen.getByRole("toolbar", { name: "Formatting" }));
  // Nothing is emitted just for being drawn: an untouched field is not a change.
  assert.deepEqual(seen, []);
});

test("a stored value is read back, through the sanitiser", async () => {
  const seen: string[] = [];
  renderPanel(
    <Harness
      seen={seen}
      initial={'<h2>Spring</h2><p dir="rtl">سلام<img src=x onerror="alert(1)"></p>'}
    />,
  );
  const { box } = await editorOf();
  assert.equal(within(box).getByRole("heading", { level: 2 }).textContent, "Spring");
  assert.equal(box.querySelector("p")?.getAttribute("dir"), "rtl");
  assert.ok(box.querySelector("[onerror]") === null);
  assert.deepEqual(seen, []);
});

test("what is written comes out sanitised, and an emptied document is empty", async () => {
  const seen: string[] = [];
  renderPanel(<Harness seen={seen} initial="<p>Light cotton</p>" />);
  const { editor } = await editorOf();

  fireEvent.click(screen.getByRole("button", { name: "Insert table" }));
  await waitFor(() => assert.match(last(seen), /<table>/));
  // The editor's own class and column widths are not the operator's content,
  // and the sanitiser is what decided so.
  assert.doesNotMatch(last(seen), /class=|style=|colgroup/);

  act(() => {
    editor.commands.setContent('<p style="text-align: center">Centred</p>', { emitUpdate: true });
  });
  await waitFor(() => assert.equal(last(seen), '<p style="text-align: center">Centred</p>'));

  act(() => {
    editor.commands.clearContent(true);
  });
  // `<p></p>` would satisfy `required`; nothing written is nothing.
  await waitFor(() => assert.equal(last(seen), ""));
});

test("a heading and a list from the toolbar", async () => {
  const seen: string[] = [];
  renderPanel(<Harness seen={seen} initial="<p>Item</p>" />);
  const { editor } = await editorOf();
  act(() => {
    editor.commands.setTextSelection(1);
  });
  fireEvent.click(screen.getByRole("button", { name: "Bulleted list" }));
  await waitFor(() => assert.equal(last(seen), "<ul><li><p>Item</p></li></ul>"));
  assert.equal(
    screen.getByRole("button", { name: "Bulleted list" }).getAttribute("aria-pressed"),
    "true",
  );
});

test("a picture is chosen from the library, with its description offered", async () => {
  const seen: string[] = [];
  const asked: string[] = [];
  renderPanel(
    <Harness
      seen={seen}
      initial="<p>Before</p>"
      services={{
        library: async ({ query, kind }) => {
          asked.push(`${kind}:${query}`);
          return [PICTURE];
        },
      }}
    />,
  );
  await editorOf();
  fireEvent.click(screen.getByRole("button", { name: "Insert image" }));
  const dialog = await screen.findByRole("dialog", { name: "Insert a picture" });
  fireEvent.click(await within(dialog).findByRole("button", { name: "harbour.jpg" }));
  const alt = within(dialog).getByRole("textbox", { name: /^Description/ }) as HTMLInputElement;
  assert.equal(alt.value, "Boats in the harbour");
  fireEvent.click(within(dialog).getByRole("button", { name: "Insert" }));
  await waitFor(() =>
    assert.match(
      last(seen),
      /<img src="https:\/\/cdn\.example\.test\/media\/med_9\/full" alt="Boats in the harbour" width="1600" height="900">/,
    ),
  );
  assert.deepEqual(asked, ["image:"]);
});

/** Puts a file in the dialog's hidden input, as the browser does when one is picked. */
async function uploadIn(dialog: HTMLElement, name: string) {
  const input = dialog.querySelector<HTMLInputElement>("input[type='file']");
  assert.ok(input, "the dialog takes a file");
  const file = new File(["x"], name, { type: "image/png" });
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fireEvent.change(input);
}

test("an uploaded picture is put in at the address the server gave, which names the file", async () => {
  const seen: string[] = [];
  const embedded: string[] = [];
  renderPanel(
    <Harness
      seen={seen}
      initial="<p>Before</p>"
      services={{
        embed: async (file) => {
          embedded.push(file.name);
          return "https://cdn.example.test/media/med_42/webp";
        },
        // Never asked while there is `embed`: its answer is the library's, not the document's.
        upload: async () => {
          throw new Error("the ordinary upload is not the editor's");
        },
      }}
    />,
  );
  await editorOf();
  fireEvent.click(screen.getByRole("button", { name: "Insert image" }));
  const dialog = await screen.findByRole("dialog", { name: "Insert a picture" });
  await uploadIn(dialog, "dock.png");
  const alt = (await within(dialog).findByRole("textbox", {
    name: /^Description/,
  })) as HTMLInputElement;
  fireEvent.change(alt, { target: { value: "The dock" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Insert" }));
  await waitFor(() =>
    assert.match(last(seen), /<img src="https:\/\/cdn\.example\.test\/media\/med_42\/webp"/),
  );
  assert.deepEqual(embedded, ["dock.png"]);
  // What is stored carries the id, which is how a server finds the file in use.
  assert.ok(last(seen).includes("med_42"));
});

test("without an editor upload, the ordinary one is used, at the address of its largest rendition", async () => {
  const seen: string[] = [];
  renderPanel(
    <Harness seen={seen} initial="<p>Before</p>" services={{ upload: async () => PICTURE }} />,
  );
  await editorOf();
  fireEvent.click(screen.getByRole("button", { name: "Insert image" }));
  const dialog = await screen.findByRole("dialog", { name: "Insert a picture" });
  await uploadIn(dialog, "harbour.jpg");
  await within(dialog).findByRole("textbox", { name: /^Description/ });
  fireEvent.click(within(dialog).getByRole("button", { name: "Insert" }));
  await waitFor(() =>
    assert.match(last(seen), /<img src="https:\/\/cdn\.example\.test\/media\/med_9\/full"/),
  );
});

test("with nowhere to get a picture from, there is no picture control", async () => {
  renderPanel(<Harness seen={[]} />);
  await editorOf();
  assert.ok(screen.queryByRole("button", { name: "Insert image" }) === null);
  // And never a video: the sanitiser keeps none, so the field never offers one.
  assert.ok(screen.queryByRole("button", { name: "Insert video" }) === null);
});

test("config narrows the editor, offers insertions, and counts against the limit", async () => {
  const seen: string[] = [];
  renderPanel(
    <Harness
      seen={seen}
      initial="<p>Hi</p>"
      field={{
        ...BODY,
        config: {
          features: ["bold", "italic", "lists", "link"],
          maxLength: 20,
          insert: [{ key: "name", label: "{{name}}", text: "{{name}}" }],
          insertLabel: "Insert a variable",
        },
      }}
    />,
  );
  await editorOf();
  assert.ok(screen.getByRole("button", { name: "Bold" }));
  for (const absent of ["Insert table", "Quote", "Strikethrough", "Right to left"]) {
    assert.ok(screen.queryByRole("button", { name: absent }) === null, absent);
  }
  assert.ok(screen.getByRole("button", { name: "Insert a variable" }));
  // Counted on the value as stored, markup included, as the backend counts it.
  assert.ok(screen.getByText("9 / 20"));
});

test("disabled, it stays readable and offers nothing", async () => {
  renderPanel(<Harness seen={[]} initial="<p>Locked</p>" disabled />);
  const { box } = await editorOf();
  await waitFor(() => assert.equal(box.getAttribute("contenteditable"), "false"));
  assert.equal(screen.getByRole("button", { name: "Bold" }).hasAttribute("disabled"), true);
});

test("read-only, the value is rendered rather than edited, and still sanitised", async () => {
  renderPanel(
    <Harness
      seen={[]}
      field={{ ...BODY, readOnly: true }}
      initial={'<h3>Shown</h3><script>alert(1)</script><a href="javascript:x">link</a>'}
    />,
  );
  const shown = await screen.findByRole("group", { name: "Body" });
  assert.equal(within(shown).getByRole("heading", { level: 3 }).textContent, "Shown");
  assert.ok(shown.querySelector("script") === null);
  assert.ok(shown.querySelector("a")?.hasAttribute("href") === false);
  assert.ok(screen.queryByRole("textbox") === null);
  assert.ok(screen.queryByRole("toolbar") === null);
});

/* ---- What is emitted is what the store keeps ----------------------------- */

/**
 * The backend's two allow-lists, copied from it: the rich-text field's
 * (`sanitize-html`'s defaults plus `img`, `del` and `ins`; `dir`, `lang`,
 * `class` and `style` limited to `text-align` everywhere) and the email
 * template's, which is much narrower. A tag or an attribute the editor writes
 * outside them is the operator's work dropped on save.
 */
const RICH_TEXT_TAGS = new Set(
  (
    "address article aside footer header h1 h2 h3 h4 h5 h6 hgroup main nav section blockquote dd div dl dt " +
    "figcaption figure hr li menu ol p pre ul a abbr b bdi bdo br cite code data dfn em i kbd mark q rb rp rt " +
    "rtc ruby s samp small span strong sub sup time u var wbr caption col colgroup table tbody td tfoot th " +
    "thead tr img del ins"
  ).split(" "),
);
const RICH_TEXT_ATTRIBUTES: Record<string, string[]> = {
  a: ["href", "name", "target", "rel", "title"],
  img: ["src", "srcset", "alt", "title", "width", "height", "loading"],
  ol: ["start", "reversed", "type"],
  td: ["colspan", "rowspan"],
  th: ["colspan", "rowspan", "scope"],
  "*": ["class", "dir", "lang", "style"],
};
const EMAIL_TAGS = new Set(
  "p br strong b em i u a ul ol li h1 h2 h3 h4 blockquote span div hr small pre".split(" "),
);
const EMAIL_ATTRIBUTES: Record<string, string[]> = {
  a: ["href", "title", "target", "rel"],
  "*": ["style"],
};

function outside(
  html: string,
  tags: Set<string>,
  attributes: Record<string, string[]>,
  alignments: RegExp,
): string[] {
  const body = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html").body;
  const problems: string[] = [];
  for (const element of body.querySelectorAll("*")) {
    const tag = element.tagName.toLowerCase();
    if (!tags.has(tag)) problems.push(`<${tag}>`);
    for (const { name, value } of element.attributes) {
      const allowed = [...(attributes[tag] ?? []), ...(attributes["*"] ?? [])];
      if (!allowed.includes(name)) problems.push(`<${tag} ${name}>`);
      if (name === "style" && !alignments.test(value)) problems.push(`style="${value}"`);
    }
  }
  return problems;
}

/** One document using everything the toolbar can make. */
const EVERYTHING =
  "<h1>One</h1><h2>Two</h2><h3>Three</h3>" +
  '<p dir="rtl" style="text-align: center"><strong>b</strong> <em>i</em> <s>s</s> <code>c</code> <u>u</u> ' +
  '<a href="https://example.test">link</a></p>' +
  "<ul><li><p>a</p></li></ul><ol><li><p>b</p></li></ol><blockquote><p>q</p></blockquote><hr>" +
  "<pre><code>code</code></pre>" +
  "<table><tbody><tr><th><p>h</p></th></tr><tr><td><p>d</p></td></tr></tbody></table>" +
  '<img src="https://cdn.example.test/a.jpg" alt="a">';

test("everything the rich-text editor writes is kept by the backend's rich-text list", async () => {
  const seen: string[] = [];
  renderPanel(<Harness seen={seen} initial="<p>x</p>" />);
  const { editor } = await editorOf();
  act(() => {
    editor.commands.setContent(EVERYTHING, { emitUpdate: true });
  });
  await waitFor(() => assert.match(last(seen), /<table>/));
  for (const kept of ['dir="rtl"', "text-align: center", "<s>", "<pre>", "<img", "<blockquote>"]) {
    assert.ok(last(seen).includes(kept), kept);
  }
  assert.deepEqual(
    outside(
      last(seen),
      RICH_TEXT_TAGS,
      RICH_TEXT_ATTRIBUTES,
      /^text-align: (left|right|center|justify|start|end)$/,
    ),
    [],
  );
});

test("an email body holds nothing the email sanitiser would drop", async () => {
  const { EMAIL_FEATURES } = await import("../../src/screens/notifications/template-form.ts");
  const seen: string[] = [];
  renderPanel(
    <Harness
      seen={seen}
      initial="<p>x</p>"
      field={{ ...BODY, config: { features: EMAIL_FEATURES, alignments: ["center"] } }}
    />,
  );
  const { editor } = await editorOf();
  act(() => {
    editor.commands.setContent(EVERYTHING, { emitUpdate: true });
  });
  await waitFor(() => assert.match(last(seen), /<h1>/));
  // The one tag it drops on purpose: a preformatted block is written as
  // `<pre><code>`, the email list keeps the `<pre>` and its text and lets the
  // `<code>` go, which loses nothing — and keeps the line breaks a seeded
  // `<pre>{{fieldsText}}</pre>` exists for.
  const html = last(seen).replaceAll("<pre><code>", "<pre>").replaceAll("</code></pre>", "</pre>");
  assert.deepEqual(
    outside(html, EMAIL_TAGS, EMAIL_ATTRIBUTES, /^text-align: (left|right|center|justify)$/),
    [],
  );
  // What the email keeps is still there.
  for (const kept of [
    "<strong>",
    "<em>",
    "<ul>",
    "<blockquote>",
    "<hr>",
    "<pre>",
    "text-align: center",
  ]) {
    assert.ok(last(seen).includes(kept), kept);
  }
});

test("an email body keeps a phone link, as the email sanitiser now does", async () => {
  const { EMAIL_FEATURES } = await import("../../src/screens/notifications/template-form.ts");
  const seen: string[] = [];
  renderPanel(
    <Harness
      seen={seen}
      initial="<p>x</p>"
      field={{ ...BODY, config: { features: EMAIL_FEATURES, alignments: ["center"] } }}
    />,
  );
  const { editor } = await editorOf();
  act(() => {
    editor.commands.setContent(
      '<p>Call <a href="tel:+982112345678">021 1234 5678</a> or <a href="mailto:care@example.test">write</a>.</p>',
      { emitUpdate: true },
    );
  });
  await waitFor(() => assert.match(last(seen), /href="tel:\+982112345678"/));
  assert.match(last(seen), /href="mailto:care@example\.test"/);
});
