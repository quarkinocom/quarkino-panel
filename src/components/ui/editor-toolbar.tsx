"use client";

import type { Editor as TiptapEditor } from "@tiptap/react";
import { useTranslations } from "next-intl";

import { useIsMac } from "@/hooks/useChord";
import { resolveChord } from "@/lib/chords";
import * as React from "react";

import type {
  EditorAlignment,
  EditorFeature,
  EditorImage,
  EditorInsertion,
} from "@/components/ui/editor";
import { ImageDialog, LinkDialog } from "@/components/ui/editor-dialogs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Toolbar, type ToolbarEntry, type ToolbarItem } from "@/components/ui/toolbar";

/**
 * The controls, and the rules they all follow.
 *
 * **It is a `Toolbar`, and no longer its own.** This file hand-rolled a row of
 * buttons, a roving-tabindex-less tab stop per control, and `title={label}` for
 * names — the browser's own tooltip, which is slow, unstyled, cannot show a
 * shortcut, and appeared *twice* here because every glyph also carried an SVG
 * `<title>`. All of that is the primitive's now, so the editor's toolbar and a
 * fork's toolbar cannot drift into two different things.
 *
 * **Pressed state is a state, not a colour.** A toggle carries `aria-pressed`;
 * a one-shot action does not, because an action that fires and forgets reads as
 * a switch that never turns off.
 *
 * **Every word comes from `messages/*.json`.** There is no English here, and
 * the chords are not English — a key legend is the same on a Persian keyboard,
 * which is why `Kbd` draws them and the string checker exempts them.
 *
 * The glyphs here stayed inline SVG. That was once the rule, on the argument
 * that sixteen icons from a package is a dependency taken on for sixteen paths
 * — and the argument was about scale, so it stopped holding at two hundred:
 * `lucide-react` is the base's icon set now. These sixteen were already
 * written and are already right, and rewriting working paths is not a change,
 * it is churn. New work reaches for `lucide-react`.
 */
interface ToolbarProps {
  editor: TiptapEditor;
  disabled?: boolean;
  /** What the document may hold; a control for anything else is not drawn. */
  features: ReadonlySet<EditorFeature>;
  alignments: readonly EditorAlignment[];
  onUploadImage?: (file: File) => Promise<string>;
  onUploadVideo?: (file: File) => Promise<string>;
  onSearchImages?: (args: { query: string; signal: AbortSignal }) => Promise<EditorImage[]>;
  insertions?: readonly EditorInsertion[];
  insertLabel?: string;
}

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true" focusable="false">
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ICONS = {
  bold: "M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z",
  italic: "M15 5h-6M14 5l-4 14M15 19H9",
  strike: "M5 12h14M16 8a4 3 0 0 0-4-2.5C9 5.5 8 7 8 8m0 8a4 3 0 0 0 4 2.5c3 0 4-1.5 4-3",
  code: "M9 8l-4 4 4 4M15 8l4 4-4 4",
  bullet: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  ordered: "M10 6h10M10 12h10M10 18h10M4 6h1v4M4 18h2M4 16h2v4H4z",
  quote: "M7 8h4v6H5v-2a4 4 0 0 1 2-4zm10 0h4v6h-6v-2a4 4 0 0 1 2-4z",
  rule: "M4 12h16",
  link: "M10 13a4 4 0 0 0 6 .5l2-2a4 4 0 0 0-6-6l-1 1M14 11a4 4 0 0 0-6-.5l-2 2a4 4 0 0 0 6 6l1-1",
  image: "M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M9 9h.01",
  video: "M4 6h11v12H4zM15 10l5-3v10l-5-3z",
  table: "M4 5h16v14H4zM4 10h16M4 15h16M10 5v14",
  undo: "M9 10H5V6M5 10a8 8 0 1 1 2 6",
  redo: "M15 10h4V6M19 10a8 8 0 1 0-2 6",
  "align-start": "M4 6h16M4 10h10M4 14h16M4 18h10",
  "align-center": "M4 6h16M7 10h10M4 14h16M7 18h10",
  "align-end": "M4 6h16M10 10h10M4 14h16M10 18h10",
  insert: "M12 5v14M5 12h14",
  rtl: "M17 5H9a4 4 0 0 0 0 8h2M13 5v14M17 5v14M6 17l-3 3 3 3",
  ltr: "M7 5h8a4 4 0 0 1 0 8h-2M11 5v14M7 5v14M18 17l3 3-3 3",
} as const;

/**
 * The chords Tiptap actually binds, read out of the installed extensions rather
 * than remembered.
 *
 * A shortcut printed beside a control is a promise, and the list people expect
 * is not the list that is true here: **the two list commands and the headings
 * bind nothing at all** in this version, so nothing is printed for them.
 *
 * The alignment row is the interesting one. `@tiptap/extension-text-align`
 * binds `Mod-Shift-l`, `-e`, `-r` and `-j` to `setTextAlign("left")`,
 * `"center"`, `"right"` and `"justify"` — and the command's first line is
 * `if (!this.options.alignments.includes(alignment)) return false`. This editor
 * configures the logical alignments, so `left` and `right` are not in the list
 * and those two chords are inert. `center` is, which is why only it appears.
 * Naming a key that does nothing is worse than naming none.
 *
 * **And `Mod`, not `Ctrl`.** Every one of these is bound by Tiptap as `Mod-b`,
 * and `prosemirror-keymap` resolves `Mod` to Cmd on a Mac. This table said
 * `Ctrl+B` and announced `Control+B`, so on a Mac the toolbar printed a
 * shortcut the editor does not bind and told the reader who cannot see it the
 * wrong modifier — the same sin as naming an inert key, one step further
 * along. `src/lib/chords.ts` resolves both halves.
 */
const CHORDS = {
  bold: "Mod+B",
  italic: "Mod+I",
  strike: "Mod+Shift+S",
  code: "Mod+E",
  quote: "Mod+Shift+B",
  "align-center": "Mod+Shift+E",
  undo: "Mod+Z",
  redo: "Mod+Shift+Z",
} as const;

type Chord = keyof typeof CHORDS;

export function EditorToolbar({
  editor,
  disabled,
  features,
  alignments,
  onUploadImage,
  onUploadVideo,
  onSearchImages,
  insertions = [],
  insertLabel,
}: ToolbarProps) {
  const t = useTranslations("editor");
  // One platform answer for the whole toolbar rather than one per control: it
  // cannot differ between two buttons in the same row, and a hook per item
  // would be eight subscriptions saying the same thing.
  const mac = useIsMac();
  const chordOf = (key: string) => {
    const chord = CHORDS[key as Chord];
    if (!chord) return {};
    const { printed, keyshortcuts } = resolveChord(chord, mac);
    return { shortcut: printed, keyshortcuts };
  };
  // Found by id rather than held in a ref: the control that clicks it is built
  // during render and handed to the toolbar, and a closure over a ref passed
  // along during render is what the compiler's ref rule refuses.
  const videoInput = React.useId();
  const [asking, setAsking] = React.useState<"link" | "image" | null>(null);
  const has = (feature: EditorFeature) => features.has(feature);
  const canPickImage = has("image") && Boolean(onSearchImages || onUploadImage);

  // Re-render on every selection and document change: a toolbar whose pressed
  // states are stale is a toolbar that lies about the caret it is describing.
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    editor.on("transaction", force);
    return () => {
      editor.off("transaction", force);
    };
  }, [editor]);

  const pick = async (
    input: HTMLInputElement | null,
    upload: ((file: File) => Promise<string>) | undefined,
    insert: (src: string) => void,
  ) => {
    const file = input?.files?.[0];
    if (!file || !upload) return;
    const src = await upload(file);
    insert(src);
    if (input) input.value = "";
  };

  /**
   * A control that reports whether it is on.
   *
   * The label is passed in rather than derived from the key, and that is not
   * verbosity for its own sake: `check-messages.mjs` follows `t("literal")` and
   * cannot follow `t(variable)`, so a helper that looked the word up would have
   * moved this whole namespace from "checked key by key" to "existence only" —
   * and a dead `editor.*` key would stop being a build failure. The gate prints
   * that distinction every run precisely so it is noticed.
   */
  const toggle = (
    key: keyof typeof ICONS,
    label: string,
    pressed: boolean,
    onSelect: () => void,
  ): ToolbarItem => ({
    key,
    label,
    icon: <Glyph d={ICONS[key]} />,
    pressed,
    disabled,
    onSelect,
    ...chordOf(key),
  });

  /** A control that does something once and has no state to report. */
  const action = (
    key: keyof typeof ICONS,
    label: string,
    onSelect: () => void,
    unavailable?: boolean,
  ): ToolbarItem => ({
    key,
    label,
    icon: <Glyph d={ICONS[key]} />,
    disabled: disabled || unavailable,
    onSelect,
    ...chordOf(key),
  });

  const style = editor.isActive("heading", { level: 1 })
    ? t("heading-1")
    : editor.isActive("heading", { level: 2 })
      ? t("heading-2")
      : editor.isActive("heading", { level: 3 })
        ? t("heading-3")
        : t("body-text");

  const inTable = editor.isActive("table");
  const tableMenu: ToolbarItem = {
    key: "table",
    label: inTable ? t("table-menu") : t("table"),
    icon: <Glyph d={ICONS.table} />,
    disabled,
    // Outside a table it inserts one; inside, the same control offers what a
    // table needs next — rows, columns, and a way out — rather than a second
    // toolbar that appears and moves everything along.
    ...(inTable
      ? {
          render: (control: React.ReactElement) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>{control}</DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onSelect={() => editor.chain().focus().addRowAfter().run()}>
                  {t("table-row-after")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => editor.chain().focus().addColumnAfter().run()}>
                  {t("table-column-after")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => editor.chain().focus().toggleHeaderRow().run()}>
                  {t("table-header-row")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => editor.chain().focus().deleteRow().run()}>
                  {t("table-row-delete")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => editor.chain().focus().deleteColumn().run()}>
                  {t("table-column-delete")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => editor.chain().focus().deleteTable().run()}>
                  {t("table-delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ),
        }
      : {
          onSelect: () =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
        }),
  };

  const alignmentControls: ToolbarEntry[] = [
    ...(alignments.includes("start")
      ? [
          toggle("align-start", t("align-start"), editor.isActive({ textAlign: "start" }), () =>
            editor.chain().focus().toggleTextAlign("start").run(),
          ),
        ]
      : []),
    ...(alignments.includes("center")
      ? [
          toggle("align-center", t("align-center"), editor.isActive({ textAlign: "center" }), () =>
            editor.chain().focus().toggleTextAlign("center").run(),
          ),
        ]
      : []),
    ...(alignments.includes("end")
      ? [
          toggle("align-end", t("align-end"), editor.isActive({ textAlign: "end" }), () =>
            editor.chain().focus().toggleTextAlign("end").run(),
          ),
        ]
      : []),
  ];

  /** A group of controls, and the separator after it only when the group drew anything. */
  const group = (key: string, items: (ToolbarEntry | false)[]): ToolbarEntry[] => {
    const drawn = items.filter((item): item is ToolbarEntry => item !== false);
    return drawn.length > 0 ? [...drawn, { kind: "separator", key: `after-${key}` }] : [];
  };

  const entries: ToolbarEntry[] = [
    ...group("marks", [
      has("bold") &&
        toggle("bold", t("bold"), editor.isActive("bold"), () =>
          editor.chain().focus().toggleBold().run(),
        ),
      has("italic") &&
        toggle("italic", t("italic"), editor.isActive("italic"), () =>
          editor.chain().focus().toggleItalic().run(),
        ),
      has("strike") &&
        toggle("strike", t("strike"), editor.isActive("strike"), () =>
          editor.chain().focus().toggleStrike().run(),
        ),
      has("code") &&
        toggle("code", t("code"), editor.isActive("code"), () =>
          editor.chain().focus().toggleCode().run(),
        ),
    ]),

    // Headings in a menu rather than six buttons: `ux` — a toolbar with twenty
    // controls is a toolbar nobody reads past the first five. The trigger is
    // the toolbar's own button, so it keeps its place in the arrow-key order;
    // `render` only decides what wraps it.
    ...group("style", [
      has("headings") && {
        key: "paragraph-style",
        label: t("paragraph-style"),
        text: style,
        disabled,
        render: (control) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>{control}</DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onSelect={() => editor.chain().focus().setParagraph().run()}>
                {t("body-text")}
              </DropdownMenuItem>
              {([1, 2, 3] as const).map((level) => (
                <DropdownMenuItem
                  key={level}
                  onSelect={() => editor.chain().focus().toggleHeading({ level }).run()}
                >
                  {t(`heading-${level}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ]),

    ...group("blocks", [
      has("lists") &&
        toggle("bullet", t("bullet-list"), editor.isActive("bulletList"), () =>
          editor.chain().focus().toggleBulletList().run(),
        ),
      has("lists") &&
        toggle("ordered", t("ordered-list"), editor.isActive("orderedList"), () =>
          editor.chain().focus().toggleOrderedList().run(),
        ),
      has("quote") &&
        toggle("quote", t("quote"), editor.isActive("blockquote"), () =>
          editor.chain().focus().toggleBlockquote().run(),
        ),
      has("divider") &&
        action("rule", t("divider"), () => editor.chain().focus().setHorizontalRule().run()),
    ]),

    ...group("inserts", [
      has("link") && toggle("link", t("link"), editor.isActive("link"), () => setAsking("link")),
      has("table") && tableMenu,
      // Absent rather than broken when nothing can supply a picture — the
      // same rule the notification bell follows, because the base names no
      // endpoint.
      canPickImage && {
        key: "image",
        label: t("image"),
        icon: <Glyph d={ICONS.image} />,
        disabled,
        onSelect: () => setAsking("image"),
      },
      has("video") &&
        Boolean(onUploadVideo) && {
          key: "video",
          label: t("video"),
          icon: <Glyph d={ICONS.video} />,
          disabled,
          onSelect: () => document.getElementById(videoInput)?.click(),
        },
      insertions.length > 0 && {
        key: "insert",
        label: insertLabel ?? t("insert"),
        icon: <Glyph d={ICONS.insert} />,
        disabled,
        render: (control: React.ReactElement) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>{control}</DropdownMenuTrigger>
            {/* Focus stays in the text: the next keystroke belongs after
                what was just put in, not on this button. */}
            <DropdownMenuContent align="start" onCloseAutoFocus={(event) => event.preventDefault()}>
              {insertions.map((one) => (
                <InsertionItem
                  key={one.key}
                  insertion={one}
                  onSelect={() => editor.chain().focus().insertContent(one.text).run()}
                />
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ]),

    // Alignment, logical rather than physical. `start` and `end` follow the
    // block's own direction, so the same document reads correctly whichever way
    // round it is — which is the whole of `a11y-rtl` applied to a document
    // rather than to a layout.
    ...group("alignment", has("align") ? alignmentControls : []),

    // Per-block direction. Not a global setting: a Persian release note quoting
    // an English error message needs both in one document.
    ...group("direction", [
      has("direction") &&
        toggle("rtl", t("direction-rtl"), editor.isActive({ dir: "rtl" }), () =>
          editor.chain().focus().setBlockDirection("rtl").run(),
        ),
      has("direction") &&
        toggle("ltr", t("direction-ltr"), editor.isActive({ dir: "ltr" }), () =>
          editor.chain().focus().setBlockDirection("ltr").run(),
        ),
    ]),

    { kind: "spacer", key: "before-history" },

    action("undo", t("undo"), () => editor.chain().focus().undo().run(), !editor.can().undo()),
    action("redo", t("redo"), () => editor.chain().focus().redo().run(), !editor.can().redo()),
  ];

  const link = editor.getAttributes("link") as { href?: string };
  const { from, to } = editor.state.selection;

  return (
    <div className="border-border bg-surface-sunken border-b p-1.5">
      <Toolbar label={t("toolbar")} items={entries} size="sm" variant="bare" wrap />

      {asking === "link" && (
        <LinkDialog
          open
          initial={link.href ?? ""}
          hasSelection={from !== to || editor.isActive("link")}
          onClose={() => setAsking(null)}
          onRemove={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            setAsking(null);
          }}
          onApply={({ href, text }) => {
            const chain = editor.chain().focus();
            if (text) {
              chain.insertContent({
                type: "text",
                text,
                marks: [{ type: "link", attrs: { href } }],
              });
            } else {
              chain.extendMarkRange("link").setLink({ href });
            }
            chain.run();
            setAsking(null);
          }}
        />
      )}
      {asking === "image" && (
        <ImageDialog
          open
          onClose={() => setAsking(null)}
          onSearch={onSearchImages}
          onUpload={onUploadImage}
          onInsert={(image) => {
            editor.chain().focus().setImage(image).run();
            setAsking(null);
          }}
        />
      )}

      {/* Outside the toolbar, because a file input is not one of its controls.
          Kept in the document so the button above has something to click. */}
      {has("video") && onUploadVideo && (
        <input
          id={videoInput}
          type="file"
          accept="video/*"
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) =>
            void pick(event.currentTarget, onUploadVideo, (src) =>
              editor.chain().focus().setVideo({ src }).run(),
            )
          }
        />
      )}
    </div>
  );
}

/** One piece of text, called by its label; its description is read after it. */
function InsertionItem({
  insertion,
  onSelect,
}: {
  insertion: EditorInsertion;
  onSelect: () => void;
}) {
  const id = React.useId();
  // Named by the label alone, or the example would be read as part of the name.
  return (
    <DropdownMenuItem
      onSelect={onSelect}
      {...(insertion.description
        ? { "aria-labelledby": `${id}-label`, "aria-describedby": `${id}-about` }
        : {})}
    >
      <span className="flex min-w-0 flex-col">
        <bdi id={`${id}-label`}>{insertion.label}</bdi>
        {insertion.description && (
          <span id={`${id}-about`} dir="auto" className="text-theme-xs text-foreground-subtle">
            {insertion.description}
          </span>
        )}
      </span>
    </DropdownMenuItem>
  );
}
