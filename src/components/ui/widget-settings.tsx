"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import {
  WIDGET_ACCENTS,
  isWidgetAccent,
  widgetAccentValue,
  type WidgetAccent,
} from "@/lib/dashboard/accents";
import { WIDGET_TITLE_MAX_LENGTH, type WidgetOverride } from "@/lib/dashboard/types";
import { Input } from "@/components/ui/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  initialConfigValue,
  parseConfigSchema,
  type ConfigField,
  type ConfigRefusal,
} from "@/lib/dashboard/config-schema";

/**
 * A widget's settings, rendered from the widget's own schema.
 *
 * **The panel knows nothing about any particular widget.** That is the same
 * problem `SchemaForm` solves for a record, and the answer is deliberately not
 * to reuse it: this grammar is one level deep with four scalar types, and its
 * failure mode is different. `SchemaForm` renders what it understands and
 * leaves what it does not; here, a form showing four of five options is a form
 * that *saves* four of five, because the layout endpoint replaces the config
 * rather than patching it.
 *
 * So a schema this form cannot read whole is not rendered at all. What is shown
 * instead names the property and the keyword, which is a bug report a backend
 * engineer can act on — see `config-schema.ts` for why that sentence matters
 * more than the control it replaces.
 */
export interface WidgetSettingsProps {
  open: boolean;
  onClose: () => void;
  /**
   * What the **server** calls this widget.
   *
   * Not the resolved title: this is the value a cleared rename falls back to,
   * and it is what the name box shows as its placeholder, so an operator can
   * see what they would get back before they get it.
   */
  serverTitle: string;
  /**
   * What this operator has stored for it — a rename, an accent, a config.
   *
   * `WidgetOverride` rather than three props, because the distinction it
   * carries is the one that matters here: a field that is **absent** is one the
   * operator never touched, which is not the same as one they set to the value
   * the server happens to send today.
   */
  override?: WidgetOverride;
  /** `WidgetCatalogEntry.configSchema`, straight from the server. */
  schema: unknown;
  /** `DashboardWidget.config` — what the server resolved, before any override. */
  config?: Record<string, unknown>;
  /**
   * The whole override, not just the config.
   *
   * One callback rather than an `onRename`, an `onRecolour` and an `onSave`,
   * because the dialog has one Save button and the endpoint has one body: three
   * callbacks would be three chances for a caller to apply two of them and
   * three writes where the operator made one decision.
   */
  onSave: (patch: WidgetOverride) => void;
  saving?: boolean;
  /**
   * Field errors from a rejected save, by property name.
   *
   * `AppError` already flattens field errors to dotted paths and `FormField`
   * already owns the `aria-describedby` wiring, so a 4xx lands under the input
   * that caused it rather than in a banner floating above the form.
   */
  errors?: Record<string, string>;
  /**
   * True when the backend stops at the first bad value.
   *
   * Said out loud, because being refused again after fixing one field reads as
   * a broken form rather than as a second problem.
   */
  stopsAtFirstError?: boolean;
  /**
   * How one choice of an `enum` setting reads. The schema carries only the
   * values, which are what is saved and are often a code; a screen that has a
   * word for a value passes it here. Omitted, the value is shown as it is.
   */
  optionLabel?: (field: string, member: string | number) => string;
}

export function WidgetSettings({
  open,
  onClose,
  serverTitle,
  override,
  schema,
  config,
  onSave,
  saving,
  errors,
  stopsAtFirstError,
  optionLabel,
}: WidgetSettingsProps) {
  const t = useTranslations("dashboard.settings");
  const parsed = React.useMemo(() => parseConfigSchema(schema), [schema]);
  const [values, setValues] = React.useState<Record<string, unknown>>({});
  // Empty means "no rename", not "a widget with no name". The box shows the
  // server's title as its placeholder, so clearing it is a visible undo rather
  // than a way to end up with a blank tile.
  const [name, setName] = React.useState("");
  const [accent, setAccent] = React.useState<WidgetAccent | null>(null);

  // Re-seed when a different widget's dialog opens. React's own "adjusting
  // state when props change" — the effect spelling is an eslint error here and
  // would also render one frame of the previous widget's settings.
  const [seen, setSeen] = React.useState<unknown>(null);
  const token = open ? schema : null;
  if (seen !== token) {
    setSeen(token);
    setName(override?.title ?? "");
    // A colour the server sent is not one this operator picked, so it does not
    // arrive selected: the picker offers the six the operator may choose from,
    // and `null` here means "whatever the server says" rather than "no colour".
    setAccent(isWidgetAccent(override?.color) ? override.color : null);
    setValues(
      parsed.ok
        ? Object.fromEntries(
            parsed.fields
              .map((field) => [field.name, initialConfigValue(field, config)])
              .filter(([, value]) => value !== undefined),
          )
        : {},
    );
  }

  return (
    <Modal layout="sections" isOpen={open} onClose={onClose} size="sm">
      <ModalHeader title={t("title", { widget: override?.title ?? serverTitle })} />
      <ModalBody scroll>
        <div className="mb-4 flex flex-col gap-4">
          {/* The identity half, and it is outside the `parsed.ok` branch on
              purpose: a schema this form cannot read is a reason the *options*
              are unavailable, not a reason the operator cannot name their own
              tile. Before this, a widget whose schema was refused offered
              nothing at all. */}
          <FormField label={t("name")} description={t("name-help")}>
            <Input
              value={name}
              maxLength={WIDGET_TITLE_MAX_LENGTH}
              placeholder={serverTitle}
              onChange={(event) => setName(event.target.value)}
            />
          </FormField>
          <AccentPicker value={accent} onChange={setAccent} />
        </div>
        {parsed.ok ? (
          <div className="flex flex-col gap-4">
            {stopsAtFirstError && Object.keys(errors ?? {}).length > 0 && (
              <Alert
                variant="info"
                title={t("first-error-title")}
                message={t("first-error-only")}
              />
            )}
            {parsed.fields.map((field) => (
              <SettingControl
                key={field.name}
                field={field}
                value={values[field.name]}
                error={errors?.[field.name]}
                optionLabel={optionLabel}
                onChange={(next) => setValues((current) => ({ ...current, [field.name]: next }))}
              />
            ))}
            {parsed.fields.length === 0 && (
              <p className="text-theme-sm text-foreground-subtle">{t("no-options")}</p>
            )}
          </div>
        ) : (
          <Refused refusals={parsed.refusals} />
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" onClick={onClose}>
          {t("cancel")}
        </Button>
        {/* Always offered, where it used to appear only for a readable schema
            with at least one field. The name and the accent are always
            editable, so there is always something this button can save. */}
        <Button
          loading={saving}
          onClick={() =>
            onSave({
              // `null` clears the override; the empty box is how an operator
              // asks for the server's own title back. `layoutOf` sends the
              // field either way and omits it only when it was never set,
              // which is the distinction this trim is careful not to lose.
              title: name.trim() === "" ? null : name.trim(),
              color: accent,
              ...(parsed.ok && parsed.fields.length > 0 ? { config: values } : {}),
            })
          }
        >
          {t("save")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

/**
 * Six swatches, and a seventh choice that is the absence of one.
 *
 * A `radiogroup` rather than six toggles, because exactly one applies and arrow
 * keys are how a radio group is operated — which is also what stops this being
 * six tab stops in a dialog that already has several.
 *
 * **The accessible name is the number, never the hue.** `accents.ts` sets out
 * why the stored value is numbered; the same argument applies to what a screen
 * reader says, and more sharply: "red" is wrong after a rebrand, and "danger"
 * is a claim about the widget that the tile makes in words elsewhere. The
 * swatch shows a sighted operator what they are picking; the number is what
 * identifies it to everyone.
 *
 * The selected one carries a ring **and** a tick, because a choice signalled by
 * colour alone inside a colour picker is the one place that rule is most
 * obviously unaffordable.
 */
function AccentPicker({
  value,
  onChange,
}: {
  value: WidgetAccent | null;
  onChange: (next: WidgetAccent | null) => void;
}) {
  const t = useTranslations("dashboard.settings");
  // `useId`, not a literal. A dialog is a component and a component renders more
  // than once — the catalogue draws four of these on one page — and two elements
  // sharing an id makes `aria-labelledby` resolve to whichever one the browser
  // found first.
  const labelId = `${React.useId()}-accent`;
  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-foreground-muted block text-sm font-medium">
        {t("accent")}
      </span>
      {/* The base's own `RadioGroup`, which is one tab stop with arrow keys
          between the options and knows which way the arrows point in Persian.
          A hand-rolled group of seven buttons was written first and thrown
          away: `a11y-rtl` is explicit that Radix provides this and that
          hand-rolled equivalents historically do not, and seven tab stops
          inside a dialog that already has several is the shape of the problem
          rather than a detail of it. */}
      <RadioGroup
        aria-labelledby={labelId}
        value={value ?? NONE}
        onValueChange={(next) => onChange(next === NONE ? null : (next as WidgetAccent))}
        className="items-center gap-2"
      >
        {WIDGET_ACCENTS.map((accent, index) => (
          <RadioGroupItem
            key={accent}
            value={accent}
            appearance="swatch"
            // A number, never a hue and never a status — `accents.ts` has the
            // argument. The swatch shows a sighted operator what they are
            // picking; this is what identifies it to everyone else.
            aria-label={t("accent-n", { n: index + 1 })}
            style={{ backgroundColor: widgetAccentValue(accent) ?? undefined }}
          />
        ))}
        {/* An option rather than a clear button. "No accent" is one of the
            things an operator can choose, so it belongs on the same axis and
            in the same arrow-key run as the other six; a button beside the
            group would be a second way to change one value. */}
        <RadioGroupItem value={NONE} appearance="card">
          <span className="text-theme-sm">{t("accent-none")}</span>
        </RadioGroupItem>
      </RadioGroup>
    </div>
  );
}

/**
 * The value standing for "no accent" inside the group.
 *
 * A radio group's value is a string, and `null` is not one — Radix reads an
 * empty string as uncontrolled, which would make the group forget the choice
 * the moment it was made. This never leaves the component: `onValueChange`
 * turns it back into `null`, which is what clears the override.
 */
const NONE = "none";

/**
 * What is shown instead of controls, and why it is not "Unsupported schema".
 *
 * A refusal carries the property and the keyword. "The option *window* uses
 * *pattern*, which this form does not understand" is something a backend
 * engineer can act on without opening a browser; "unsupported" sends them
 * looking. The dialog stays open and read-only rather than closing, because the
 * operator asked to see the settings and the honest answer is that these exist
 * and this panel cannot edit them yet.
 */
function Refused({ refusals }: { refusals: ConfigRefusal[] }) {
  const t = useTranslations("dashboard.settings");
  return (
    <div className="flex flex-col gap-3">
      <Alert variant="warning" title={t("refused")} message={t("refused-body")} />
      <ul className="text-theme-xs text-foreground-muted flex flex-col gap-1">
        {refusals.map((refusal, index) => (
          <li key={index}>
            {refusal.property
              ? t(`refusal.${refusal.reason}`, {
                  property: refusal.property,
                  detail: refusal.detail,
                })
              : t("refusal.schema", { detail: refusal.detail })}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SettingControl({
  field,
  value,
  error,
  optionLabel,
  onChange,
}: {
  field: ConfigField;
  value: unknown;
  error?: string;
  optionLabel?: WidgetSettingsProps["optionLabel"];
  onChange: (value: unknown) => void;
}) {
  const t = useTranslations("dashboard.settings");
  // The schema's own `title` is the server's text, already localised, the same
  // rule the widget's own title follows. There is nothing to translate here and
  // nothing to invent when it is absent: the property name is what the backend
  // calls it, and inventing a prettier one hides which key is being saved.
  // Plain strings again: this moved into `FormField`, so a label and a
  // description take their own direction wherever a field is drawn rather than
  // only where somebody remembered to wrap them.
  const label = field.title ?? field.name;
  const description = field.description;

  if (field.type === "boolean") {
    return (
      <FormField label={label} description={description} error={error} orientation="horizontal">
        <Checkbox checked={value === true} onCheckedChange={(next) => onChange(next === true)} />
      </FormField>
    );
  }

  if (field.enum) {
    return (
      <FormField label={label} description={description} error={error}>
        <NativeSelect
          value={value === undefined ? "" : String(value)}
          onChange={(event) => {
            const raw = event.target.value;
            // A numeric enum's member has to go back as a number, or the
            // backend's own validator refuses a value it offered.
            onChange(field.type === "string" ? raw : Number(raw));
          }}
        >
          <option value="">{t("unset")}</option>
          {field.enum.map((member) => (
            <option key={String(member)} value={String(member)}>
              {field.optionLabels?.[String(member)] ??
                (optionLabel ? optionLabel(field.name, member) : String(member))}
            </option>
          ))}
        </NativeSelect>
      </FormField>
    );
  }

  const numeric = field.type === "number" || field.type === "integer";
  return (
    <FormField label={label} description={description} error={error}>
      <Input
        type={numeric ? "number" : "text"}
        inputMode={field.type === "integer" ? "numeric" : undefined}
        step={field.type === "integer" ? 1 : undefined}
        min={field.minimum}
        max={field.maximum}
        value={value === undefined ? "" : String(value)}
        onChange={(event) => {
          const raw = event.target.value;
          if (!numeric) return onChange(raw);
          // An empty box is "no value", not zero — clearing a number and saving
          // 0 is how a limit of ten becomes a limit of none.
          onChange(raw === "" ? undefined : Number(raw));
        }}
      />
    </FormField>
  );
}
