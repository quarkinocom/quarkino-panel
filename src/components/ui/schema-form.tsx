"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import { flushSync } from "react-dom";

import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { SaveBar, type SaveBarProps } from "@/components/ui/save-bar";
import { FieldRow, FieldSet } from "@/components/ui/field-set";
import { FormField } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import { isAppError } from "@/lib/api/app-error";
import { cn } from "@/lib/cn";
import { joinPath, setAtPath } from "@/lib/forms/paths";
import { emptyValueFor, getField } from "@/lib/forms/registry";
import { serverFieldIssues } from "@/lib/forms/server-issues";
import type { FieldIssue, FieldMetadata, FormIssues, FormValues } from "@/lib/forms/types";
import { validateForm } from "@/lib/forms/validate";

export interface SchemaFormProps extends Omit<
  React.ComponentPropsWithoutRef<"form">,
  "onSubmit" | "onChange" | "defaultValue"
> {
  /** As the server described them. The renderer walks these and nothing else. */
  fields: readonly FieldMetadata[];
  /** The record being edited, in server shape. Each type's `parse` converts it. */
  defaultValues?: FormValues;
  /**
   * Throws to signal failure. An `AppError` with `fields` is mapped back onto
   * the inputs by dotted path. Anything else, a path no input has included, is
   * said above the fields, and what was typed stays.
   */
  onSubmit: (values: FormValues) => Promise<void> | void;
  /** Every keystroke, for a caller that needs to warn before navigation. */
  onChange?: (values: FormValues) => void;
  submitLabel: string;
  /**
   * What the toast says when it worked. **Required**, because a form cannot
   * know the word and `ux` is firm that a success message says what happened
   * rather than "Success" — so a form that submits without saying what it did
   * does not compile.
   */
  successMessage: string | (() => string);
  cancel?: React.ReactNode;
  disabled?: boolean;
  /**
   * A list of what is wrong, above the form, on a failed submit.
   *
   * For a long form, where an error below the fold is found by scrolling.
   * Each entry is a link that takes focus to its field. It is announced once,
   * by taking focus itself when the submit fails — never as a live region per
   * blur, which would speak on every field an operator leaves. Off by
   * default: a form of four fields has its errors in view already.
   */
  errorSummary?: boolean;
  /**
   * Ends the form in a `SaveBar`, for a form that is the page. `cancel` is not
   * drawn then: the bar has its own. A form in a dialog leaves this out.
   */
  saveBar?: Pick<SaveBarProps, "onCancel" | "cancelLabel" | "conflict">;
}

/**
 * A form rendered from field metadata.
 *
 * Nothing here knows a field type. It walks the metadata, asks the registry
 * for a control, and recurses where the entry says it nests — so adding a type
 * is adding a registry entry, which is the rule `schema-forms` exists to
 * protect. A fork registers its own type and this file does not change.
 *
 * It holds the values itself rather than taking them as a prop. A controlled
 * long form re-renders every field on every keystroke, and the caller almost
 * never wants the intermediate values — `onChange` is there for the one who
 * does.
 */
export function SchemaForm({
  fields,
  defaultValues,
  onSubmit,
  onChange,
  submitLabel,
  successMessage,
  cancel,
  disabled,
  errorSummary = false,
  saveBar,
  className,
  ...props
}: SchemaFormProps) {
  const t = useTranslations("forms");
  const toast = useToast();
  const form = React.useRef<HTMLFormElement>(null);
  const summary = React.useRef<HTMLDivElement>(null);
  const formId = React.useId();

  const [values, setValues] = React.useState<FormValues>(() => seed(fields, defaultValues));
  // A field that was not there when the form opened starts as the form was told
  // to open it, not empty: a switch that is on would otherwise appear as off.
  const complete = seedNew(fields, values, defaultValues);
  if (complete !== values) setValues(complete);
  const [touched, setTouched] = React.useState<ReadonlySet<string>>(new Set());
  const [submitted, setSubmitted] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  /**
   * The operator has changed something since the form opened or last saved.
   *
   * Held with the page (`unsaved-work.ts`), so a session that ends under this
   * form keeps the page instead of reloading it through sign-in and throwing
   * the input away.
   */
  const [dirty, setDirty] = React.useState(false);
  useUnsavedWork(dirty);
  /**
   * A form that is the page asks before a link takes the operator away from
   * what they typed, and the browser asks before a reload. Where it was going,
   * while the question is open.
   */
  const [leaving, setLeaving] = React.useState<(() => void) | null>(null);
  /** Already-worded messages from the server, keyed by the same dotted paths. */
  const [serverIssues, setServerIssues] = React.useState<Record<string, string>>({});

  /** Why the last submit was refused, where no one field is to blame. */
  const [failure, setFailure] = React.useState<{ message?: string } | null>(null);

  const clientIssues = React.useMemo(() => validateForm(fields, values), [fields, values]);

  /**
   * Told once the change is drawn, not from inside the update: a caller that
   * sets its own state from `onChange` would otherwise be setting it while
   * this form renders, which React refuses with a warning.
   */
  const told = React.useRef(true);
  const onChangeRef = React.useRef(onChange);
  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  React.useEffect(() => {
    if (told.current) return;
    told.current = true;
    onChangeRef.current?.(values);
  }, [values]);

  const update = React.useCallback((path: string, value: unknown) => {
    setDirty(true);
    told.current = false;
    setValues((current) => setAtPath(current, path, value));
    // A server complaint is about the value that was sent. The moment the
    // operator changes it, the complaint is about nothing.
    setServerIssues((current) => {
      if (!(path in current)) return current;
      const next = { ...current };
      delete next[path];
      return next;
    });
  }, []);

  const markTouched = React.useCallback((path: string) => {
    setTouched((current) => (current.has(path) ? current : new Set(current).add(path)));
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Enter in a field submits as the button does: neither sends twice, or while held.
    if (disabled || pending) return;
    // Rendered now rather than at the end of the handler, so the summary
    // exists to take focus in the lines below.
    flushSync(() => setSubmitted(true));

    const issues = validateForm(fields, values);
    const firstInvalid = Object.keys(issues)[0];
    if (firstInvalid && errorSummary) {
      // The summary takes focus, which is what announces it — once, and read
      // from its heading down. The fields are one link away from it.
      summary.current?.focus();
      return;
    }
    if (firstInvalid) {
      // Focus rather than only colouring: an operator who pressed submit at the
      // bottom of a long form has no idea which field above them failed.
      form.current
        ?.querySelector<HTMLElement>(
          `[data-path="${CSS.escape(firstInvalid)}"] :is(input,select,textarea,[tabindex])`,
        )
        ?.focus();
      return;
    }

    setPending(true);
    setFailure(null);
    try {
      await onSubmit(serialise(fields, values));
      setDirty(false);
      toast({
        title: typeof successMessage === "function" ? successMessage() : successMessage,
        variant: "success",
      });
    } catch (error) {
      // `AppError.fields` is already flattened to dotted paths by the adapter,
      // which is the whole reason client issues use the same shape: one place
      // renders both.
      const issues = serverFieldIssues(error);
      const wrapper = (path: string) =>
        form.current?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`);
      const placed = Object.entries(issues?.fields ?? {}).filter(([path]) => wrapper(path));
      setServerIssues(Object.fromEntries(placed));
      const first = placed[0]?.[0];
      if (first !== undefined) {
        wrapper(first)
          ?.querySelector<HTMLElement>(":is(input,select,textarea,[tabindex])")
          ?.focus();
      }
      // Whatever no field can carry is said for the form as a whole. Only an
      // `AppError` has words meant for a reader; a thrown `TypeError` has not.
      const unplaced = Object.entries(issues?.fields ?? {}).filter(([path]) => !wrapper(path));
      if (!issues || unplaced.length > 0) {
        setFailure({
          message:
            unplaced.map(([, message]) => message).join(" ") ||
            (isAppError(error) ? error.message : undefined),
        });
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      ref={form}
      noValidate
      onSubmit={handleSubmit}
      {...props}
      className={cn("flex flex-col gap-5", className)}
    >
      {errorSummary && submitted && Object.keys(clientIssues).length > 0 && (
        <ErrorSummary
          ref={summary}
          fields={fields}
          issues={clientIssues}
          anchorFor={(path) => anchorId(formId, path)}
          onJump={(path) =>
            form.current
              ?.querySelector<HTMLElement>(
                `[data-path="${CSS.escape(path)}"] :is(input,select,textarea,[tabindex])`,
              )
              ?.focus()
          }
        />
      )}

      {/* Not with a conflict, which the bar at the foot already explains. */}
      {failure && !saveBar?.conflict && (
        <div role="alert">
          <Alert
            variant="danger"
            title={t("not-saved")}
            message={failure.message || t("not-saved-body")}
          />
        </div>
      )}

      <SchemaFields
        formId={formId}
        fields={fields}
        values={values}
        parents={[]}
        clientIssues={clientIssues}
        serverIssues={serverIssues}
        touched={touched}
        submitted={submitted}
        disabled={disabled || pending}
        onValueChange={update}
        onFieldBlur={markTouched}
      />

      {saveBar && (
        <LeaveGuard dirty={dirty && !pending} onAttempt={(proceed) => setLeaving(() => proceed)} />
      )}
      {saveBar && (
        <ConfirmDialog
          tone="danger"
          open={leaving !== null}
          onOpenChange={(open) => {
            if (!open) setLeaving(null);
          }}
          title={t("leave-title")}
          description={t("leave-body")}
          confirmLabel={t("leave-confirm")}
          cancelLabel={t("leave-stay")}
          onConfirm={() => {
            const proceed = leaving;
            setDirty(false);
            setLeaving(null);
            proceed?.();
          }}
        />
      )}

      {saveBar ? (
        <SaveBar
          {...saveBar}
          submitLabel={submitLabel}
          saving={pending}
          disabled={disabled}
          dirty={dirty}
          status={
            !errorSummary && submitted && Object.keys(clientIssues).length > 0
              ? t("has-errors", { count: Object.keys(clientIssues).length })
              : undefined
          }
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {cancel}
          <Button type="submit" loading={pending} disabled={disabled}>
            {submitLabel}
          </Button>
          {/* The count, not the messages: each message is already beside its own
            field, and repeating them here would be the same error twice. Not
            with a summary, which says it already and takes focus to say it. */}
          {!errorSummary && submitted && Object.keys(clientIssues).length > 0 && (
            <p role="alert" className="text-theme-sm text-danger-strong">
              {t("has-errors", { count: Object.keys(clientIssues).length })}
            </p>
          )}
        </div>
      )}
    </form>
  );
}

/**
 * The guard as a component of its own, drawn only for a form that is the page:
 * it reads the router, which a form inside a dialog or a catalogue cell need
 * not have.
 */
function LeaveGuard({
  dirty,
  onAttempt,
}: {
  dirty: boolean;
  onAttempt: (proceed: () => void) => void;
}) {
  useLeaveGuard(dirty, onAttempt);
  return null;
}

interface SchemaFieldsProps {
  formId: string;
  fields: readonly FieldMetadata[];
  values: FormValues;
  parents: readonly (string | number)[];
  clientIssues: FormIssues;
  serverIssues: Record<string, string>;
  touched: ReadonlySet<string>;
  submitted: boolean;
  disabled?: boolean;
  onValueChange: (path: string, value: unknown) => void;
  onFieldBlur: (path: string) => void;
}

/**
 * One level of the metadata, recursing where a type nests.
 *
 * The recursion is driven by the registry entry's `container` flag rather than
 * by a hardcoded check for `GROUP`, so a fork's own nesting type recurses too
 * without this file learning its name.
 */
function SchemaFields({
  formId,
  fields,
  values,
  parents,
  clientIssues,
  serverIssues,
  touched,
  submitted,
  disabled,
  onValueChange,
  onFieldBlur,
}: SchemaFieldsProps) {
  const t = useTranslations("forms");

  return (
    <>
      {pairHalves(fields, (field) => {
        const path = joinPath(parents, field.key);
        const entry = getField(field.type);
        const value = values?.[field.key];

        if (!entry) return <UnsupportedField key={path} field={field} path={path} />;

        if (entry.container && field.fields?.length) {
          const rows: unknown[] = field.repeatable
            ? Array.isArray(value)
              ? value
              : []
            : [value ?? {}];
          // A form's own section is a card with its name as the header. Below
          // the top, or with rows of its own, it is a legend over boxes, so a
          // card never ends up inside a card.
          const section = parents.length === 0 && !field.repeatable;
          const inner = (row: unknown, index: number) => (
            <SchemaFields
              formId={formId}
              fields={field.fields!}
              values={(row ?? {}) as FormValues}
              parents={field.repeatable ? [...parents, field.key, index] : [...parents, field.key]}
              clientIssues={clientIssues}
              serverIssues={serverIssues}
              touched={touched}
              submitted={submitted}
              disabled={disabled}
              onValueChange={onValueChange}
              onFieldBlur={onFieldBlur}
            />
          );
          return (
            /* Through `FieldSet` rather than a `<fieldset>` written here, which
               is what this used to be — and it was the base's *only* field
               group, private to this file. The lesson one component over:
               two renderers of one thing drift, and the half that drifts is
               the half nobody is looking at. The association of `help` with
               the group is the part that was missing here and is now
               impossible to forget, because this file no longer writes it. */
            <FieldSet
              key={path}
              data-path={path}
              legend={field.label}
              description={field.help}
              // The group takes the form's state too, which the hand-rolled
              // `<fieldset>` never did: a disabled form used to step down
              // eighteen labels and leave every group heading above them at
              // full strength.
              disabled={disabled}
              variant={section ? "card" : "plain"}
            >
              {section
                ? inner(rows[0], 0)
                : rows.map((row, index) => (
                    <div
                      key={index}
                      className="border-border bg-surface rounded-panel flex flex-col gap-4 border p-4"
                    >
                      {inner(row, index)}
                      {field.repeatable && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={disabled}
                          className="self-start"
                          // Names the row it removes. A column of identical
                          // "Remove" buttons tells a screen-reader user which group
                          // they are in and nothing about which row.
                          aria-label={t("remove-row", { group: field.label, row: index + 1 })}
                          onClick={() =>
                            onValueChange(
                              path,
                              rows.filter((_, at) => at !== index),
                            )
                          }
                        >
                          {t("remove-row-label")}
                        </Button>
                      )}
                    </div>
                  ))}
              {field.repeatable && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  className="self-start"
                  // A new row starts empty rather than as a copy of the last:
                  // duplicating the previous row is how a form ends up with
                  // three records of the same thing nobody edited.
                  onClick={() => onValueChange(path, [...rows, {}])}
                >
                  {t("add-row", { group: field.label })}
                </Button>
              )}
            </FieldSet>
          );
        }

        // A server message is already worded; a client issue is a key. Server
        // wins: it is the authority, and it is about the value that was sent.
        const server = serverIssues[path];
        const client = clientIssues[path];
        const show = server ?? (touched.has(path) || submitted ? client : undefined);
        const message = typeof show === "string" ? show : show ? messageFor(t, show) : undefined;

        const Control = entry.control;
        if (!Control) return <UnsupportedField key={path} field={field} path={path} />;
        return (
          <div key={path} data-path={path} id={anchorId(formId, path)}>
            {/* `readOnly` is its own prop and is **not** folded into
                `disabled`, which is what this line used to do for every one of
                the eighteen registered controls.
      
                The two are different claims: `disabled` is the form saying the
                control is unavailable, `readOnly` is the server saying the
                value is shown rather than collected. Folded together, a
                read-only text field arrived as `disabled readonly` — faded and
                out of the tab order, which is exactly the cost `schema-forms`
                puts shape 4 last to avoid — and the switch arrived carrying
                `disabled` and `aria-readonly` at once, two contradictory claims
                on one element. Each control reads `field.readOnly` for itself
                and answers it in the highest shape it can reach. */}
            <FormField
              label={field.label}
              description={field.help ?? undefined}
              error={message}
              required={field.required}
              disabled={disabled}
              readOnly={field.readOnly}
            >
              <Control
                field={field}
                value={value}
                path={path}
                disabled={disabled}
                onChange={(next: unknown) => onValueChange(path, next)}
                onBlur={() => onFieldBlur(path)}
              />
            </FormField>
          </div>
        );
      })}
    </>
  );
}

/**
 * Draws the fields in order, two neighbouring halves to a row. A half with no
 * half after it takes the line, rather than leaving a hole beside it.
 */
function pairHalves(
  fields: readonly FieldMetadata[],
  draw: (field: FieldMetadata) => React.ReactNode,
): React.ReactNode[] {
  const drawn: React.ReactNode[] = [];
  for (let at = 0; at < fields.length; at += 1) {
    const field = fields[at]!;
    const next = fields[at + 1];
    if (field.width === "half" && next?.width === "half") {
      drawn.push(
        <FieldRow key={`${field.key}+${next.key}`}>
          {draw(field)}
          {draw(next)}
        </FieldRow>,
      );
      at += 1;
    } else {
      drawn.push(draw(field));
    }
  }
  return drawn;
}

/**
 * The id a summary link points at: the field's wrapper, so following the link
 * without script still scrolls to it. A dotted, indexed path is not a tidy id,
 * so it is reduced to the characters an id and a fragment agree on.
 */
function anchorId(formId: string, path: string): string {
  return `${formId}-field-${path.replace(/[^\w-]/g, "-")}`;
}

/** Every field's label by path, walking the metadata the way validation does. */
function labelsByPath(
  fields: readonly FieldMetadata[],
  parents: readonly (string | number)[] = [],
  into: Map<string, string> = new Map(),
): Map<string, string> {
  for (const field of fields) {
    const path = joinPath(parents, field.key);
    into.set(path, field.label);
    // A row's children share their labels across rows, so they are found by
    // the path with its indices taken out.
    if (field.fields?.length) labelsByPath(field.fields, [...parents, field.key], into);
  }
  return into;
}

const ErrorSummary = React.forwardRef<
  HTMLDivElement,
  {
    fields: readonly FieldMetadata[];
    issues: FormIssues;
    anchorFor: (path: string) => string;
    onJump: (path: string) => void;
  }
>(function ErrorSummary({ fields, issues, anchorFor, onJump }, ref) {
  const t = useTranslations("forms");
  const headingId = React.useId();
  const labels = React.useMemo(() => labelsByPath(fields), [fields]);
  const entries = Object.entries(issues);

  return (
    <div
      ref={ref}
      // Focusable so it can be moved to, and named by its heading so it is
      // read from the top when it is.
      tabIndex={-1}
      role="group"
      aria-labelledby={headingId}
      className="border-danger bg-danger-subtle rounded-panel focus-visible:outline-ring border p-4 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <h2 id={headingId} className="text-theme-sm text-danger-strong font-semibold">
        {t("summary-title", { count: entries.length })}
      </h2>
      <ul className="mt-2 flex flex-col gap-1">
        {entries.map(([path, issue]) => (
          <li key={path}>
            <a
              href={`#${anchorFor(path)}`}
              onClick={(event) => {
                // The fragment scrolls to the field; this puts the cursor in it,
                // which is what the operator followed the link to do.
                event.preventDefault();
                onJump(path);
              }}
              className="text-theme-sm text-danger-strong focus-visible:outline-ring rounded-mark underline underline-offset-2 focus-visible:outline-2"
            >
              <span dir="auto">{labels.get(path.replace(/\.\d+(?=\.|$)/g, "")) ?? path}</span>
              {": "}
              {messageFor(t, issue)}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
});

/**
 * A `key` and its parameters resolved against the catalogue.
 *
 * This indirection is the point of the whole issue shape: a rule returns
 * `{ key: "too-long", values: { max: 120 } }` and never a sentence, so the
 * Persian panel says the Persian thing without any rule knowing it exists.
 */
function messageFor(
  t: (key: string, values?: Record<string, string | number>) => string,
  issue: FieldIssue,
) {
  return t(`errors.${issue.key}`, issue.values);
}

/**
 * A type nothing has registered.
 *
 * Throws in development, because a developer who wired a form to an
 * unregistered type should find out at once — the same refusal shape the
 * adapter uses. In production it renders the label and says the field is not
 * editable here, and **keeps the stored value in the payload**: silently
 * dropping it would make a save quietly erase data the operator never saw.
 */
function UnsupportedField({ field, path }: { field: FieldMetadata; path: string }) {
  const t = useTranslations("forms");
  if (process.env.NODE_ENV !== "production") {
    throw new Error(
      `No control registered for field type "${field.type}" (key "${field.key}"). ` +
        `Register one with registerField("${field.type}", …).`,
    );
  }
  return (
    <div data-path={path} className="border-border rounded-panel border border-dashed p-4">
      {/* The one place a field's label is drawn without `FormField`, so it is
          the one place that has to say this itself. */}
      <p className="text-theme-sm text-foreground font-medium">
        <span dir="auto">{field.label}</span>
      </p>
      <p className="text-theme-xs text-foreground-subtle mt-1">{t("unsupported-field")}</p>
    </div>
  );
}

/** Server values into form values, through each type's own `parse`. */
function seed(fields: readonly FieldMetadata[], defaults?: FormValues): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    const entry = getField(field.type);
    const raw = defaults?.[field.key];

    if (entry?.container && field.fields?.length) {
      values[field.key] = field.repeatable
        ? (Array.isArray(raw) ? raw : []).map((row) =>
            seed(field.fields!, (row ?? {}) as FormValues),
          )
        : seed(field.fields, (raw ?? {}) as FormValues);
      continue;
    }

    values[field.key] =
      raw === undefined ? emptyValueFor(field) : entry?.parse ? entry.parse(raw, field) : raw;
  }
  return values;
}

/** And back out again, so the server receives what it described. */
/** The values with those of fields that have none yet, or the same object where all have. */
function seedNew(
  fields: readonly FieldMetadata[],
  values: FormValues,
  defaults?: FormValues,
): FormValues {
  let next = values;
  for (const field of fields) {
    if (!(field.key in values)) {
      next = { ...next, ...seed([field], defaults) };
    } else if (getField(field.type)?.container && field.fields?.length && !field.repeatable) {
      const held = (values[field.key] ?? {}) as FormValues;
      const inside = seedNew(field.fields, held, defaults?.[field.key] as FormValues | undefined);
      if (inside !== held) next = { ...next, [field.key]: inside };
    }
  }
  return next;
}

function serialise(fields: readonly FieldMetadata[], values: FormValues): FormValues {
  const out: FormValues = {};
  for (const field of fields) {
    const entry = getField(field.type);
    const value = values[field.key];

    if (entry?.container && field.fields?.length) {
      out[field.key] = field.repeatable
        ? (Array.isArray(value) ? value : []).map((row) =>
            serialise(field.fields!, (row ?? {}) as FormValues),
          )
        : serialise(field.fields, (value ?? {}) as FormValues);
      continue;
    }

    out[field.key] = entry?.serialise ? entry.serialise(value, field) : value;
  }
  return out;
}
