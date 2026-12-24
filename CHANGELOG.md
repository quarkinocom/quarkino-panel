# Changelog

## Unreleased

- **Breaking:** `SMS_PART_LIMITS` is gone and `smsPartsOf(text, limits)` takes the part sizes
  (`SmsPartLimits`), which come from whoever sends the message; `smsPartLimitsOf` reads them
  defensively. `TextareaField` with `config.measure: "sms"` counts messages only when
  `config.smsParts` is given, and characters otherwise; `config.cutAt` is now said for
  `"length"` too. Migration: pass `smsParts: { gsm7: { single, each }, ucs2: { single, each } }`
  where a count of messages was shown.
- A new optional `embed` field service: a RICHTEXT uploads its own pictures through it (the
  address the server gives a document) and falls back to `upload`.
- `FieldInsertion` and `EditorInsertion` take an optional `description`, a quieter line read
  after the label and kept out of the item's name.
- A `RowsColumn` of kind `text` takes `maxBytes` (UTF-8) and `maxBytesUnless`.
- `DescribedField` takes `scopesSecret`; `DescribedWording.rebinds` is said under such a
  field while a secret is held, and `describedRebinds` names the held secrets to type again
  once one changes.
- `RICHTEXT` draws the full `Editor` (Tiptap) in every form, loaded only when such a field
  mounts; the small `contenteditable` editor (`RichTextEditor.tsx`) is gone. The field's
  picture control now browses the media library through a new optional `library` field
  service. Migration: a fork that registered its own `RICHTEXT` keeps it; nothing imported
  `RichTextEditor` outside the field.
- `Editor` takes `features`, `alignments`, `clean`, `maxLength`, `onSearchImages`,
  `insertions` and `insertLabel`. With `features` omitted it offers what it did before. Links
  are asked for in a dialog rather than `window.prompt`, and an empty document emits `""`
  instead of `<p></p>`.
- `sanitizeHtml` keeps `dir`, `lang` and `style` limited to one `text-align`, plus the prose
  tags the backend's rich-text allow-list keeps (`del`, `ins`, `sub`, `sup`, `mark` and
  others), so alignment and direction survive the round trip.
- `TextField` and `TextareaField` read `config.insert`; `TextareaField` reads
  `config.measure` (`"length"` or `"sms"`) and `config.cutAt`.
- First public version: a standalone fork of a private admin-panel base, reduced to the
  Quarkino backend, relicensed under Apache-2.0, with CI on GitHub Actions.
