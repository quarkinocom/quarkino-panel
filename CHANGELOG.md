# Changelog

## Unreleased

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
