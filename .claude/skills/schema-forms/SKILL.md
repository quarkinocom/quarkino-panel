---
name: schema-forms
description: The schema-driven form renderer — the 21 field types, the registry that maps them to controls, validation, and the FormField contract that makes a11y impossible to forget. Use when building any form or adding a field type.
---

# Schema Forms

Quarkino Core describes its own forms. Five endpoints return field metadata:

```
GET /admin/field-metadata/content/{key}
GET /admin/field-metadata/form/{key}
GET /admin/field-metadata/spec/{key}
GET /admin/field-metadata/setting/{key}
GET /admin/field-metadata/profile
```

Forms are therefore **rendered from JSON**, not hand-assembled. This is the largest single
component in the base.

## The 21 types

The union across the spec's enums:

```
TEXT  TEXTAREA  RICHTEXT  NUMBER  BOOLEAN  DATE
SELECT  MULTISELECT  CHECKBOX  RADIO
EMAIL  PHONE  URL
IMAGE  GALLERY  ALBUM  VIDEO  FILE
REFERENCE  GROUP  TAXONOMY
```

Note that the spec uses several *subsets* of this list in different places (a form field
offers 11 types, a content field 16, a setting 6). Render the union; let the metadata decide
what is offered where.

## The registry

One map from type → control. Adding a type is **adding a registry entry**, never editing the
renderer.

```ts
registerField("PHONE", { control: PhoneField, parse, serialize, validate });
```

Consequences the registry must support, because Quarkino needs them:

- `REFERENCE` is an async combobox against another resource — it needs a search endpoint
  passed in by the caller, since the base does not know resource names.
- `GROUP` nests — the renderer must recurse, and validation errors must address nested paths.
  **The nesting is the base's convention, not the spec's**: the field-metadata response is
  flat, there is no nested `fields` anywhere in it, and `GROUP` sits in the type enum with
  nowhere declared to put its children. An adapter fills `FieldMetadata.fields` in from
  wherever the backend actually puts it.
- `TAXONOMY` is a tree picker, not a select.
- `IMAGE` / `GALLERY` / `ALBUM` / `FILE` obey an **upload policy** (Quarkino's
  `admin-upload-policies`: counts, byte bounds, allowed types, renditions). The control reads
  its limits from the field metadata and enforces them before upload, then still handles the
  server's rejection.

A fork may register additional types. The base must never need editing for that to work.

### How many options before a choice becomes a search

`RADIO` and `MULTISELECT` draw every option while there are few, and hand over to a search once
there are many — **the line is five** (`CHECKBOX_GROUP_AT_MOST` in `MultiSelectField`, and the
same number `RadioField` writes down for one-of-few). Up to five, every option is readable
without an interaction; past it, a column of controls is a list somebody has to scroll to read.

| type | at most five | more |
|---|---|---|
| `MULTISELECT` | `CheckboxGroup` | `Combobox` with `multiple` |

The options are always the field's own static `config.options`, so the count is known before
anything renders and the control cannot flip under the operator's hands. A list the server
searches is `REFERENCE`, never this. A native multiple `<select>` is never an answer.

## FormField owns accessibility

A field is **never assembled by hand**. `FormField` generates the ids, associates label,
description and error, points `aria-describedby` at whichever parts actually exist, and sets
`aria-invalid`. Controls read all of that from context.

This is deliberate: it makes the correct thing automatic and the incorrect thing impossible.
A call site cannot forget an association it never writes.

**It could overwrite one, though, and that took a later fix to close.** `useFormField` hands the
control an `id` and every control spreads `{...props}` after it, so a caller's own `id` wins —
and the `<label htmlFor>` goes on naming the generated one, pointing at an element that no
longer has it. The control then has no accessible name at all, in one word, with no type error
and no console warning. Found while `/calendar`'s event form was rebuilt onto `FormField` in
The rebuild was correct in every other respect and three fields still had no name,
because the ids were left in place from the markup being replaced. That is how every port from
hand-written markup will do it again.

So a known id — for an `aria-controls` elsewhere, a deep link, a third-party script — goes on
the **field**:

```tsx
<FormField label={t("event-title")} controlId="event-title">
  <Input … />
</FormField>
```

and the label follows it there. `scripts/check-form-primitives.mjs` refuses an `id` written on
a control inside a `FormField`, so the sentence above is true rather than aspirational.

## `readOnly` is not `disabled`

`FieldMetadata.readOnly` is the server saying **this value is shown, not collected**.
`disabled` is the *form* saying this control is not available right now. They are different
claims and must not render the same, because the difference has a cost attached: a disabled
control leaves the tab order, and a value somebody is meant to read has to stay reachable.

Only three of the 21 types have a `readonly` attribute to lean on. For the rest the rule is
an outcome rather than an attribute — **the value stays readable and announced, and nothing
on screen offers to change it** — and each control reaches it in the highest of these four
shapes it can:

1. **The platform's own `readonly`.** Every text-like input: `TEXT`, `TEXTAREA`, `NUMBER`,
   `EMAIL`, `URL`, and the national half of `PHONE`. Focusable, selectable, copyable, not
   editable.
2. **`aria-readonly`, and the change refused.** Where there is no attribute but the role
   carries the value — `checkbox`, `switch`, `radiogroup`, `combobox`, `listbox`,
   `spinbutton`, `textbox`. The control stays, keeps its tab stop, announces "read only",
   and its change handler returns without committing. `BOOLEAN`, `CHECKBOX`, `RADIO`,
   `MULTISELECT` and `REFERENCE` are here. ARIA is advisory: it announces the state, it does
   not stop the click, so the handler has to.
3. **Render the value instead of the control**, where the control is a machine for mutating
   rather than a thing holding a value. `RICHTEXT` renders the sanitised document instead of
   an editor; the media types render the asset strip instead of an uploader; `TAXONOMY`
   renders the chosen terms instead of a tree of forty checkboxes and their expanders.

   **And where the value is a line of text, render it into a read-only `<Input>` rather than
   a `<span>`** — which is shape 3's outcome through shape 1's mechanism, and the reason it
   is worth spelling out is that it does not cost the tab stop shape 3 normally costs. The
   value stays focusable, selectable and copyable, and it announces itself from the platform
   instead of from a described note. `SELECT` and `DATE` take this, and so does `PHONE`'s
   dialling code — so a read-only `SELECT`, `DATE`, `PHONE` and `TEXT` are the same object on
   screen, which is most of what makes the treatment below look like one decision.
4. **`disabled`, last, and only where none of the three is reachable.** It costs the tab
   stop, and that cost is why it is last rather than the default.

   **Nothing in the base takes this shape.** The one example used to be `PHONE`'s dialling
   code, on the true grounds that a native `<select>` ignores `readonly` — and the example
   stopped holding when the third shape turned out to be reachable for every
   `<select>` here. The shape stays written down because a fork may register a control that
   needs it; if you find yourself reaching for it, the question to answer first is why the
   value cannot simply be rendered.

And across all four, the part that is not about attributes at all:

> **A control that exists only to mutate is absent, not disabled.** *Remove*, *Move earlier*,
> *Add files*, the cross on a chip, the button that clears a picker — a greyed-out control is
> still an offer, and it is an offer the form will not honour. Do not draw it.

### The visual language

Two signals, and both come from **`FormField`**, because a per-control decision is how
sixteen of eighteen controls stayed silent until then.

- **The mark.** `<FormField readOnly>` puts a lock glyph and the word beside the label, from
  `messages/*.json`. This is the half that reaches every control: a switch, a radio group, a
  taxonomy tree and a media strip have no field box to paint, and painting the two toggles
  alone would have implied the other sixteen were editable. It is `aria-hidden`, on the same
  terms as the required `*` — the control announces its own state where its role allows
  `aria-readonly`, and `FormField` renders an `sr-only` note for the ones whose role does
  not, exactly as it already does for `required`.
- **The surface.** `READ_ONLY_SURFACE`, exported from `form-field.tsx`, on the controls that
  have a field box: `bg-surface-sunken` and **`border-dashed`**. The dashed border is the
  not-colour-alone half and it is load-bearing rather than decorative —
  `--app-surface-sunken` and `--app-background` are the same value in dark, so a fill alone
  disappears the moment a field sits on the page rather than on a card, and a border *style*
  is one of the few things forced-colors mode preserves where a background and an opacity are
  both replaced.

The visual is deliberately *not* a fade. Fading is what `disabled` looks like here, and a
read-only field that looks disabled has told the operator the wrong thing. Where the control
promises a *click* the pointer stops promising it (`cursor-default`); a read-only text input
keeps `cursor: text`, because it is still selectable.

### `readOnly` is not `disabled` in the renderer either

`SchemaForm` passes them down as two props. Until then it computed
`disabled={disabled || field.readOnly}` for both `FormField` and the control, so **every** one
of the eighteen arrived disabled — shape 1 had never shipped, and the two controls that moved
to shape 2 arrived carrying `disabled` and `aria-readonly` at once. Nothing saw it because no
fixture in the catalogue set `readOnly`, and the catalogue's own cell passed the two
separately. If you add a prop that a field and a form can both set, look at what the renderer
does with the pair before trusting the controls.

## Validation

- Client-side, derived from the field metadata — required, type, bounds, pattern.
- **A rule returns a translation key and its parameters, never a message.**
  `{ key: "too-long", values: { max: 120 } }`, resolved against `messages/*.json` by the
  renderer. This is the reason the engine is hand-rolled rather than Zod:
  Zod's messages are English strings, so using it would have meant overriding every one of
  them — which is most of the work it was brought in to do. There is also no type inference
  to gain, because the schema is built from *runtime* metadata and the value is
  `Record<string, unknown>` either way. Non-negotiable #2 wins over the convenience.
- Bounds come from `config`, by convention. The five `field-metadata` endpoints declare
  **only `required`** as a constraint; `minLength` / `maxLength` live on
  `/admin/content-fields`, a different surface, and `config` is `additionalProperties: true`.
  Read it defensively — a `config` that says something unexpected must not throw a form away.
- The server is still the authority. Map `AppError.fields` (see `data-layer`) back onto the
  matching inputs by name, including nested `GROUP` paths.
- A field that fails server-side but passed client-side is a schema-derivation bug worth
  fixing, not a message to shrug at.

## Submission

- Disable submit while pending; never let a double-click double-post.
- On failure, keep the user's input. Losing a half-filled long form is the single most
  resented thing an admin panel does.
- **Including when the failure is the session ending.** Typed input holds the page through
  `useUnsavedWork`, so an expired session does not reload it through sign-in; the
  operator signs in again in another tab and carries on. A form built without `SchemaForm`
  must call `useUnsavedWork(dirty)` itself or it is the one form this does not protect.
- On success, say what happened — the toast says "Saved", not "Success".

## Related

- The controls themselves: `component-standards`. Their keyboard behaviour: `a11y-rtl`.
