"use client";

import * as LabelPrimitive from "@radix-ui/react-label";
import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ForeignText, useFieldSetDisabled } from "@/components/ui/field-set";
import { cn } from "@/lib/cn";

interface FormFieldContextValue {
  controlId: string;
  /** The `<label>`'s id, for a surface the control opens that is named after the field. */
  labelId: string;
  descriptionId?: string;
  statusId?: string;
  errorId?: string;
  /** Names the hidden "required" note, for controls that cannot carry the attribute. */
  requiredId?: string;
  /** Names the hidden "read only" note, for controls whose role refuses the state. */
  readOnlyId?: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
  readOnly: boolean;
}

/**
 * The roles `aria-required` is defined for.
 *
 * `FormField` used to set the attribute on whatever it was given, and axe
 * caught it: a date picker's trigger is a `button`, and `aria-required` on a
 * button is not a nuance — it is invalid, and a screen reader is entitled to
 * drop it. The attribute is only meaningful on roles that hold a value.
 *
 * The list is deliberately short. Being wrong by *omission* here costs
 * nothing — the control falls back to the described note below, which is valid
 * everywhere — while being wrong by inclusion puts an illegal attribute back
 * on an element.
 */
const ROLES_ALLOWING_REQUIRED = new Set([
  "textbox",
  "searchbox",
  "combobox",
  "checkbox",
  "radiogroup",
  "listbox",
  "spinbutton",
  "gridcell",
  "tree",
  // `switch` is a `checkbox` in ARIA's own hierarchy and inherits the property
  // from it. It is here because `Switch` now declares its role — see
  // `ROLES_ALLOWING_READONLY` — and declaring a role must not quietly change
  // what a control announces about a different attribute.
  "switch",
]);

/**
 * The roles `aria-readonly` is defined for.
 *
 * The same shape as the list above and for the same reason: the attribute is
 * only meaningful on a role that holds a value, and a screen reader is
 * entitled to drop it anywhere else. `button` is deliberately absent — a
 * date-picker trigger is a button, which is why `DATE` renders its value
 * rather than announcing a state its element cannot carry.
 *
 * Unlike the required list this one is applied **only to a declared role**.
 * When the two lists were split, "no role" could not be trusted to
 * mean "native input" — `Slider`, `Switch` and `Select` all called the hook
 * bare. That is closed: every non-native caller now declares what it
 * presents, and the one bare caller left is a native `<select>`. The strict
 * rule stays anyway, because it is what makes the *next* bare caller safe by
 * default, and being wrong by omission still costs nothing.
 */
const ROLES_ALLOWING_READONLY = new Set([
  "textbox",
  "searchbox",
  "combobox",
  "checkbox",
  "switch",
  "radiogroup",
  "listbox",
  "spinbutton",
  "gridcell",
]);

/**
 * The one surface a read-only value sits in.
 *
 * Exported from here rather than from a module of its own because this is
 * where the mechanism is: a control that already reads its association from
 * `useFormField()` adds one class and cannot then paint read-only differently
 * from its fifteen siblings. `schema-forms` names the two claims that must not
 * look alike, and this is the half that is not a fade.
 *
 * **`border-dashed` is the load-bearing half, not the fill.**
 * `--app-surface-sunken` and `--app-background` are the same value in dark, so
 * a field sitting on the page rather than on a card gets no fill at all there;
 * and a border *style* is one of the few things forced-colors mode preserves,
 * where a background and an opacity are both replaced. So the fill is the
 * everyday signal and the dash is the one that always holds — which is also
 * what "not colour alone" asks for.
 *
 * No `cursor` here: a read-only text input is still selectable and copyable,
 * and `cursor: text` is the honest pointer for it. The controls that promise a
 * *click* — the switch, the box, the picker — turn that promise off with
 * `aria-readonly:cursor-default` where the attribute lands on the element that
 * makes it.
 */
export const READ_ONLY_SURFACE = "bg-surface-sunken border-dashed";

/**
 * The field box: the surface every control that *looks like an input* draws.
 *
 * Five components had this written out by hand — `Input`, `Textarea`,
 * `NativeSelect`, `Select`'s trigger and `DatePicker`'s trigger — and measured
 * token by token over the whole `cn()` call, **17 of them were identical in all
 * five**. Not just geometry: the whole disabled and focus story was in there
 * too, five times.
 *
 * That is not a tidiness complaint. `globals.css`' override surface promises a
 * fork that re-branding is a token edit, and *"if re-branding ever requires
 * editing a component, that component has a hardcoded value"*. The tokens here
 * were honoured all along — the **composition** was not, so a fork wanting a
 * shorter field, a thinner focus ring or no shadow edited five files with
 * nothing to tell it there were five. `READ_ONLY_SURFACE` above is the same
 * answer to the same question, and `menu-parts.tsx` is it at a larger scale.
 *
 * **What is deliberately not in here** is everything the five legitimately
 * disagree about, and it stays inline at each call site where a reader can see
 * it: `h-11` and `appearance-none` (a textarea has no fixed height),
 * `placeholder:*` (a trigger has no placeholder attribute — `Select` uses
 * `data-[placeholder]` and `DatePicker` colours its own span),
 * `text-foreground` (which `DatePicker` deliberately omits, because its inner
 * span carries value-versus-placeholder colour), `pe-11` for a chevron the
 * component draws itself, and the flex row two of them need. A constant plus
 * five variant props would be worse than five copies: it hides the differences
 * behind a knob instead of leaving them where they can be read.
 */
export const FIELD_BOX = [
  "w-full rounded-control border bg-transparent px-4 py-2.5 text-sm transition shadow-theme-xs",
  "focus:border-ring focus:ring-primary/10 focus:ring-3 focus:outline-hidden",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

/**
 * The edge, which is a state rather than a surface — so it is a separate
 * constant and the ternary choosing between these stays visible at each call
 * site.
 *
 * **One spelling, and adopting it closed a drift.** `Input` and `Textarea`
 * carried the focus half — `focus:border-danger focus:ring-danger/10` — and
 * `NativeSelect`, `Select` and `DatePicker` had `border-danger` alone. The
 * consequence is small and in the wrong direction: focus an invalid field in
 * those three and the ring and border went back to `primary`, so the field
 * stopped looking wrong exactly while the operator was in it fixing it. The
 * error text and `aria-invalid` were never affected — this is paint — but paint
 * that clears itself on focus is paint that argues with what is announced.
 */
export const FIELD_EDGE_INVALID = "border-danger focus:border-danger focus:ring-danger/10";

/** No claim about the value: the ordinary edge. */
export const FIELD_EDGE_REST = "border-border-strong";

/**
 * The same focus ring, for a field box whose focus lands on a **child**.
 *
 * It was decided against this constant when `Combobox` was the one box shaped
 * like this: two constants that differ only in a variant prefix looked like the
 * copy the first one was meant to prevent. By then that shape was written out
 * four times: `Combobox`, `EditorSurface`, and two wrappers in the demo that
 * put a glyph beside an `Input` by hand. A fifth was on the way, since
 * `Input`'s adornments need it. So there is one declared twin now, and
 * `tests/design-system/field-box.test.ts` refuses a sixth copy written inline.
 *
 * The prefix is the only difference, and the difference is real. `focus:`
 * cannot fire on a `<div>` that never takes focus, and `focus-within:` on a
 * bare `<input>` would light the ring whenever anything inside took focus.
 * The input has no children, so that is the input itself, and the result is
 * the same box with the rule written against the wrong element.
 */
export const FIELD_GROUP_FOCUS =
  "focus-within:border-ring focus-within:ring-primary/10 focus-within:ring-3";

/** `FIELD_EDGE_INVALID` for the same box: the ring keeps its colour while focused. */
export const FIELD_GROUP_EDGE_INVALID =
  "border-danger focus-within:border-danger focus-within:ring-danger/10";

/**
 * `FIELD_BOX` drawn around an input and its adornments rather than on the
 * input itself. The height stays at the call site, as it does for
 * `FIELD_BOX`.
 *
 * **Disabled sinks the box rather than fading it.** A faded box fades the unit
 * with it, and the sweep measured "MB" at 2.32:1 in a disabled field. WCAG's
 * exemption for an inactive control covers the control, and axe agrees, but
 * the unit is a word on the page that says what the value means. The panel
 * answered this once already for the label beside a disabled control, and
 * again for `Combobox`'s chips: disabled means "you cannot change this", not
 * "you cannot read it". So the value fades on the input itself, and the unit
 * stays readable on a sunken surface.
 */
export const FIELD_GROUP = [
  "flex w-full items-center gap-2 rounded-control border bg-transparent px-4 text-sm transition shadow-theme-xs",
  FIELD_GROUP_FOCUS,
  "has-disabled:cursor-not-allowed has-disabled:bg-surface-sunken",
].join(" ");

export interface UseFormFieldOptions {
  /**
   * The ARIA role this control will actually present — the one on the element
   * the result is spread onto, which for a Radix primitive is not always the
   * role the component's name suggests, or any role at all.
   *
   * Passing it is how a control says "I am a button", and the point of the
   * option is that the *hook* decides which attributes are safe rather than
   * each control deciding whether to filter what it was handed. A control that
   * filters is a control that can forget.
   *
   * Omit it **only** for a native input, textarea or select, whose implicit
   * role takes the attributes below. Now that is a checked claim rather
   * than an assumption: every Radix-backed control here declares its role, the
   * one bare caller is `NativeSelect`, and `tests/gates/form-field-role.test.ts`
   * names any new caller that neither declares what it presents nor writes
   * down why it need not.
   */
  role?: string;
}

const FormFieldContext = React.createContext<FormFieldContextValue | null>(null);

/**
 * Reads the association a `FormField` set up.
 *
 * A control calls this and spreads the result. It cannot forget the wiring
 * because it never writes it — which is the whole point. The audit that started
 * this work found 17 of 31 controls with no accessible name and **zero** with
 * `aria-invalid` or `aria-describedby`, all of them wired by hand.
 */
/**
 * The enclosing field's label id, or `undefined` outside a `FormField`.
 *
 * Separate from `useFormField` because that one's return is spread onto the
 * control, and a label's id is not an attribute the control carries — it is
 * what a *surface the control opens* is named after. A date picker's panel is
 * a dialog, and "dialog" is all a screen reader says about one nobody named;
 * `PopoverContent` reads this, so every popover a field opens is named after
 * the field without the field having to say so.
 */
/**
 * Stops a field's wiring at a composite control's edge.
 *
 * Every primitive reads `FormField`'s context and takes its id, its
 * description and its error. A control made of several of them — a group of
 * checkboxes — is the one field, and its parts are not: left alone, each box
 * would claim the field's id, so three elements would share one and the label
 * would name the first. The group takes the wiring; its parts render inside
 * this and wire themselves.
 */
export function FormFieldBoundary({ children }: { children: React.ReactNode }) {
  return <FormFieldContext.Provider value={null}>{children}</FormFieldContext.Provider>;
}

export function useFormFieldLabelId(): string | undefined {
  return React.useContext(FormFieldContext)?.labelId;
}

export function useFormField({ role }: UseFormFieldOptions = {}) {
  const context = React.useContext(FormFieldContext);
  if (!context) {
    return {
      id: undefined,
      "aria-describedby": undefined,
      "aria-invalid": undefined,
      "aria-required": undefined,
      "aria-readonly": undefined,
      disabled: undefined,
    } as const;
  }
  const {
    controlId,
    statusId,
    descriptionId,
    errorId,
    requiredId,
    readOnlyId,
    invalid,
    required,
    disabled,
    readOnly,
  } = context;

  // A role that cannot carry the attribute still has to *say* it is required,
  // and `aria-describedby` is valid on every role there is. So the fact moves
  // rather than being dropped: the attribute where it is legal, the described
  // note where it is not, and never both — announcing it twice is noise.
  //
  // `role === undefined` here means the caller is a native input, textarea or
  // select, whose implicit role takes the attribute. That used to be an
  // assumption and it was false — `Slider` spread this onto a Radix root that
  // is a `<span>` — and now it is a checked claim instead: every
  // non-native caller declares its role, and the gate test names one that
  // stops.
  const attribute = required && (role === undefined || ROLES_ALLOWING_REQUIRED.has(role));

  // The same move for `readOnly`, one attribute over. The difference is that
  // an undeclared role gets the note rather than the attribute: see
  // `ROLES_ALLOWING_READONLY` for why "no role" cannot be assumed to mean
  // "native input" in this repo.
  const readOnlyAttribute = readOnly && role !== undefined && ROLES_ALLOWING_READONLY.has(role);

  return {
    id: controlId,
    // Only point at parts that exist — an aria-describedby naming a missing id
    // is announced as nothing, which is worse than omitting it.
    "aria-describedby":
      [
        invalid ? errorId : undefined,
        statusId,
        descriptionId,
        attribute ? undefined : requiredId,
        readOnlyAttribute ? undefined : readOnlyId,
      ]
        .filter(Boolean)
        .join(" ") || undefined,
    "aria-invalid": invalid || undefined,
    "aria-required": attribute || undefined,
    "aria-readonly": readOnlyAttribute || undefined,
    disabled: disabled || undefined,
  } as const;
}

export interface FormFieldProps {
  label: React.ReactNode;
  /** Helper text. Announced with the control. */
  description?: React.ReactNode;
  /** When present the field is invalid; the message is announced. */
  error?: React.ReactNode;
  /**
   * A standing fact about the field, shown beside its name — *Active*,
   * *Beta*, *Deprecated*, a count.
   *
   * **Beside the `<label>` and not inside it**, which is the whole of that defect and
   * was measured rather than assumed. A `<label>`'s text content is the
   * accessible name of the control it points at, so the source block's badge
   * inside the label gave its input the name **"Endpoint URL Active"** — a
   * status welded onto a name. Rendered here as a sibling and joined into the
   * `aria-describedby` this component already assembles, the name stays
   * "Endpoint URL" and the status is still announced, as what it is.
   *
   * Not typed as a `Badge`: a caller may put a plain word there, and a slot
   * named for one component is a slot that grows a second one.
   */
  status?: React.ReactNode;
  required?: boolean;
  disabled?: boolean;
  /**
   * The server saying this value is shown, not collected.
   *
   * Separate from `disabled` on purpose, and the separation is the whole of
   * They are different claims, and a form that folds one into the other
   * tells the operator the wrong thing *and* takes a value they were meant to
   * read out of the tab order to say it. See `schema-forms`.
   */
  readOnly?: boolean;
  /**
   * Where the control sits relative to its label.
   *
   * `vertical` is the default and every field in this base was one until recently:
   * label, then control, then whatever the field has to say about itself.
   *
   * `horizontal` puts the control first and the label beside it, which is the
   * only honest arrangement for a control that is a **mark rather than a box**
   * — a checkbox, a switch, a radio. A 20px square under a full-width label is
   * a layout nobody chose; it is what you get when one arrangement is the only
   * one there is.
   *
   * It is for a control that sizes itself, and that is enforced rather than
   * asked for: the control is wrapped in a `shrink-0` span, so a `w-full`
   * input handed to a horizontal field cannot squeeze its own label out of the
   * row. If the control wants the whole width, the field is vertical.
   */
  orientation?: "vertical" | "horizontal";
  /**
   * A known id for the control, when the caller genuinely needs one.
   *
   * **The supported way to have one, and the reason it is a prop here rather
   * than an attribute on the control.** `useFormField` hands the control
   * an `id` and every control spreads `{...props}` after it, so a caller's own
   * `id` silently wins — and the `<label htmlFor>` goes on naming the generated
   * one, pointing at an element that no longer has that id. The control then
   * has no accessible name at all, in one word, with nothing saying so.
   *
   * That is not hypothetical. `/calendar`'s event form was rebuilt onto
   * `FormField`, was correct in every other respect, and three of its
   * fields had no name: the ids were left in place from the hand-written markup
   * being replaced, which is exactly how every port from hand-written markup
   * will do it again.
   *
   * Set here and the label follows it, because the association is this
   * component's to keep. `scripts/check-form-primitives.mjs` refuses an `id` on
   * a control inside a `FormField` and names this prop, so the incorrect thing
   * is unavailable rather than discouraged — which is what `schema-forms`
   * claims about this component and, until now, was not true of it.
   */
  controlId?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Owns the label, description and error association for one control.
 *
 * Generates the ids, points `aria-describedby` at whichever parts actually
 * exist, and sets `aria-invalid` — so a red border always comes with an
 * announced error rather than being decoration.
 */
export function FormField({
  label,
  description,
  error,
  status,
  required = false,
  disabled = false,
  readOnly = false,
  orientation = "vertical",
  controlId,
  className,
  children,
}: FormFieldProps) {
  const base = React.useId();
  const t = useTranslations("form");

  // A `<fieldset disabled>` already switches off every control inside it, but
  // it cannot switch off a `<label>` — a label is not a form control and takes
  // no `:disabled`. Read here rather than left to the browser so the group's
  // claim and the field's are one claim, and a disabled group does not draw
  // full-strength labels over faded inputs. See `field-set.tsx`.
  const disabledByGroup = useFieldSetDisabled();
  const isDisabled = disabled || disabledByGroup;

  const value: FormFieldContextValue = {
    controlId: controlId ?? `${base}-control`,
    labelId: `${base}-label`,
    // `&& !error`, and the omission was a real defect rather than a nicety.
    // The description is *rendered* only while there is no error — a message
    // replaces it — but the id used to be published whenever `description` was
    // truthy, so a field carrying both announced an `aria-describedby` naming
    // an element that was not in the document. `SchemaForm` passes
    // `description={field.help}` and `error={message}` together, so that was
    // every invalid field with help text on it. The rule this file already
    // states two lines down — only point at parts that exist — has to hold at
    // the point the id is minted, not only where the list is assembled.
    statusId: status ? `${base}-status` : undefined,
    descriptionId: description && !error ? `${base}-description` : undefined,
    errorId: error ? `${base}-error` : undefined,
    requiredId: required ? `${base}-required` : undefined,
    readOnlyId: readOnly ? `${base}-readonly` : undefined,
    invalid: !!error,
    required,
    disabled: isDisabled,
    readOnly,
  };

  const horizontal = orientation === "horizontal";

  /* The three pieces, built once and arranged twice.

     Written this way rather than as two `return`s because the second copy is
     where a wiring drifts: this file's whole argument is that a call site
     cannot forget an association it never writes, and two full markup trees
     inside the component would put that same risk one level up. Every id, the
     required `*`, the lock and both `sr-only` notes are therefore
     constructed once and only their *order* differs. */

  const labelElement = (
    <LabelPrimitive.Root
      id={value.labelId}
      htmlFor={value.controlId}
      className={cn(
        "block text-sm font-medium",
        // The gap between the label and the control, which only exists when
        // the control is under it. Beside it, `gap-3` on the row is the gap.
        horizontal ? undefined : "mb-1.5",
        // A step down, not a fade.
        //
        // This was `opacity-50`, which put the label at **2.32:1** in
        // light. WCAG exempts "an inactive user interface component" and a
        // reviewer could argue this is part of one — but the exemption
        // follows the element, and a `<label>` is not the disabled thing;
        // it is the only text saying *what* the disabled thing is. So the
        // label steps down to the third text step, which is measured
        // legible on both grounds, and the control below it still looks
        // inert.
        isDisabled ? "text-foreground-subtle" : "text-foreground-muted",
      )}
    >
      {/* `dir="auto"` on the text and **not** on the `<label>`, which is the
          whole distinction this fix turns on. A label is data — a fork's
          backend names its own fields, and a Persian panel listing fields the
          server named in English is the normal case here — so its direction
          has to come from the text rather than from the page. But the
          `<label>` also holds three things that are *ours*: the required `*`,
          the lock and the `sr-only` notes, all out of `messages/*.json` and
          all therefore in the page's language. `dir="auto"` on the element
          would resolve the whole run from the label's first strong character
          and take the panel's own marks with it — including which side the
          `*` lands on. The span isolates exactly the part that is not ours.

          The isolation is the attribute's, not something added here: the HTML
          rendering rules give `[dir]` `unicode-bidi: isolate`, so a Latin
          label inside a Persian legend cannot reorder its neighbours either. */}
      <ForeignText text={label} />
      {required && (
        <span className="text-danger-strong" aria-hidden="true">
          {" *"}
        </span>
      )}
      {/* The mark, and it is the half of the treatment that reaches all
          eighteen controls.

          A switch, a radio group, a taxonomy tree and a media strip have no
          field box to paint, and painting the two
          toggles alone would have implied the other sixteen were editable.
          A word beside the label is the only signal every control can carry
          from one place — and it is not a colour, which is what AC 1 asks
          for.

          `aria-hidden`, on the same terms as the `*` above: the control
          announces its own state where its role allows the attribute, and
          the `sr-only` note below covers the ones whose role does not.
          Announcing it from all three would be the noise this file already
          refuses for `required`. */}
      {readOnly && (
        <span
          aria-hidden="true"
          className="text-foreground-subtle ms-1.5 inline-flex items-center gap-1 align-middle text-xs font-normal"
        >
          <Lock className="size-3" />
          {t("read-only")}
        </span>
      )}
    </LabelPrimitive.Root>
  );

  /* The label and whatever standing fact the caller put beside it.

     A row rather than the status inside the label, because a `<label>`'s text
     content *is* the accessible name of its control — measured with
     Playwright's own name computation on the source block's markup, which gave
     the input the name "Endpoint URL Active". Two other spellings were checked
     in the same run: `aria-hidden` on a badge inside the label also clears the
     name, and it clears the status out of the accessible tree entirely, which
     is worse than describing it. Beside plus `aria-describedby` is the one that
     keeps both.

     `min-w-0` on the label so a long name shortens rather than pushing the
     status out of the row, and `items-baseline` so a badge sits on the label's
     baseline instead of centring against its box. */
  const labelRow = status ? (
    <div className="flex min-w-0 items-baseline gap-2">
      <span className="min-w-0">{labelElement}</span>
      <span id={value.statusId} className="shrink-0">
        {status}
      </span>
    </div>
  ) : (
    labelElement
  );

  const notes = (
    <>
      {/* The word, for the controls whose role refuses the attribute. It is
          rendered whenever the field is required and referenced only by
          those controls, so an input announces "required" once from its own
          state rather than twice. */}
      {required && (
        <span id={value.requiredId} className="sr-only">
          {t("required")}
        </span>
      )}

      {/* And the same for read-only, referenced only by the controls whose
          role refuses `aria-readonly`.

          Now those are the ones that render their *value* instead of a
          control — a chip strip, an asset strip, a sanitised document — and
          two of the three have nothing left to hang an attribute on at all.
          The note still reaches them, because it is an ordinary node: a
          screen reader reading the field linearly meets it right after the
          value, which is where the visible mark is too. */}
      {readOnly && (
        <span id={value.readOnlyId} className="sr-only">
          {t("read-only")}
        </span>
      )}
    </>
  );

  const messages = (
    <>
      {/* Both wrapped, like the label, and the block deliberately left alone —
          which is the one thing here that had to be looked at rather than
          reasoned about. `dir` on the `<p>` fixes the ordering *and* takes the
          alignment with it, because text-align resolves against the block's own
          direction; on an inline span it fixes the ordering alone. The first
          spelling was tried and photographed: in a right-to-left form it threw
          an English help line to the opposite edge while the Persian one two
          fields below stayed where it was, and the label above it did not move
          either, because a span was already what the label used.

          Bidi correctness is about not scrambling a sentence. It is not a
          licence for one string to re-lay-out the column it sits in — a field's
          column has one alignment, and it comes from the page.

          The error is the less obvious of the two and is deliberate. A client
          rule here returns a key and the renderer resolves it, so that message
          is in the page's language — but `AppError.fields` maps a *server's*
          message back onto the input that failed, and that one is not. One
          string, either origin, no way to tell them apart at this depth:
          `auto` is the answer for exactly that case. */}
      {description && !error && (
        <p id={value.descriptionId} className="text-foreground-subtle leading-prose mt-1.5 text-xs">
          <ForeignText text={description} />
        </p>
      )}
      {error && (
        <p id={value.errorId} className="text-danger-strong leading-prose mt-1.5 text-xs">
          <ForeignText text={error} />
        </p>
      )}
    </>
  );

  return (
    <FormFieldContext.Provider value={value}>
      <div className={cn("w-full", className)}>
        {horizontal ? (
          <div className="flex items-start gap-3">
            {/* `shrink-0`, so a control that asked for the whole width cannot
                take it and leave the label a single character per line. The
                arrangement is for a mark rather than a box, and this is what
                says so in code instead of in a comment. */}
            <span className="shrink-0">{children}</span>
            {/* `min-w-0` on the text column for the mirror-image reason: a
                label with a long unbroken run in it would otherwise set the
                column's floor and push the row past its own container. */}
            <div className="min-w-0 flex-1">
              {labelRow}
              {notes}
              {messages}
            </div>
          </div>
        ) : (
          <>
            {labelRow}
            {children}
            {notes}
            {messages}
          </>
        )}
      </div>
    </FormFieldContext.Provider>
  );
}
