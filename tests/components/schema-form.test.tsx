/**
 * Reference test for a **component**.
 *
 * `testing` names the four things a component test is for, and this covers all
 * four on purpose rather than testing one thing well:
 *
 * 1. **The states**, not just the happy one — *"a component test that only
 *    covers the success state has tested a third of the component."*
 * 2. **Keyboard operation.**
 * 3. **That `AppError.fields` lands on the right inputs** — named in the skill,
 *    and the single most valuable assertion in the repo, because a server
 *    error attached to the wrong control sends an operator to fix a field that
 *    was already correct.
 * 4. **Behaviour, never class strings.** Nothing below asserts on markup: every
 *    query is by role, label or text, which is what the operator has too.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { SchemaForm } from "../../src/components/ui/schema-form.tsx";
import { registerBasicFields, registerComplexFields } from "../../src/components/fields/index.tsx";
import type { AppError } from "../../src/lib/api/app-error.ts";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";

// GROUP is a container and lives in the complex set, so a form with nesting
// needs both. Registering twice is a no-op by design.
registerBasicFields();
registerComplexFields();

/** A GROUP with a leaf inside it, because nesting is where paths go wrong. */
const FIELDS: FieldMetadata[] = [
  { key: "title", type: "TEXT", label: "Title", required: true },
  {
    key: "contact",
    type: "GROUP",
    label: "Contact",
    required: false,
    fields: [{ key: "email", type: "EMAIL", label: "Email", required: false }],
  },
];

test("a required field is refused before the server ever hears about it", async () => {
  const user = userEvent.setup({ document });
  let submitted = false;

  renderPanel(
    <SchemaForm
      fields={FIELDS}
      onSubmit={() => {
        submitted = true;
      }}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );

  await user.click(screen.getByRole("button", { name: "Save" }));

  // The point is not that a message appeared; it is that nothing was sent. A
  // form that validates and submits anyway has validated for decoration.
  assert.equal(submitted, false, "an invalid form must not reach the server");
});

test("a server field error lands on the input it names, nested path and all", async () => {
  const user = userEvent.setup({ document });

  renderPanel(
    <SchemaForm
      fields={FIELDS}
      defaultValues={{ title: "A title" }}
      onSubmit={() => {
        // The shape a backend's 422s are normalised into: dotted paths, so
        // a nested GROUP input can be found from a flat response. `AppError`
        // is an interface rather than a class on purpose — it crosses a
        // serialisation boundary, and a class would not survive it.
        const error: AppError = {
          code: "validation_failed",
          status: 422,
          message: "Invalid",
          fields: { "contact.email": "That address is already in use." },
        };
        throw error;
      }}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );

  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => {
    const email = screen.getByLabelText(/Email/);
    // Attached to the control, not printed in a summary somewhere: the operator
    // has to be taken to the field, and a screen reader has to be told which
    // one is wrong.
    assert.equal(email.getAttribute("aria-invalid"), "true");
    assert.ok(
      screen.getByText("That address is already in use."),
      "the server's own words, shown against the field it named",
    );
  });

  // And the field that was fine is still fine.
  assert.notEqual(screen.getByLabelText(/Title/).getAttribute("aria-invalid"), "true");
});

test("the whole form is reachable and submittable from the keyboard", async () => {
  const user = userEvent.setup({ document });
  const submitted: Record<string, unknown>[] = [];

  renderPanel(
    <SchemaForm
      fields={FIELDS}
      onSubmit={(next) => {
        submitted.push(next as Record<string, unknown>);
      }}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );

  // Tab order, not `.focus()`: the question is whether an operator who never
  // touches a pointer can reach every control, and in the order the form reads.
  await user.tab();
  assert.equal(document.activeElement, screen.getByLabelText(/Title/));
  await user.keyboard("Typed with a keyboard");

  await user.tab();
  assert.equal(document.activeElement, screen.getByLabelText(/Email/));
  await user.keyboard("someone@example.test");

  await user.tab();
  assert.equal(document.activeElement, screen.getByRole("button", { name: "Save" }));
  await user.keyboard("{Enter}");

  await waitFor(() => assert.equal(submitted.length, 1));
  // And what arrived is what was typed, with the nested field nested.
  assert.equal(submitted[0].title, "Typed with a keyboard");
  assert.deepEqual(submitted[0].contact, { email: "someone@example.test" });
});

test("it renders in Persian and right-to-left without a second component", async () => {
  // One component, both locales. A panel that needed a mirrored variant would
  // have two components to keep in step, and the second would drift.
  renderPanel(
    <SchemaForm
      fields={FIELDS}
      onSubmit={() => {}}
      submitLabel="ذخیره"
      successMessage="ذخیره شد"
    />,
    { locale: "fa" },
  );

  assert.ok(screen.getByRole("button", { name: "ذخیره" }));
  assert.equal(document.documentElement.dir, "rtl");
});

test("input nobody has saved holds the page, and saving or leaving releases it", async () => {
  const user = userEvent.setup({ document });
  const { hasUnsavedWork } = await import("../../src/lib/api/react/unsaved-work.ts");

  const view = renderPanel(
    <SchemaForm
      fields={FIELDS}
      onSubmit={() => undefined}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );

  // Opening a form is not unsaved work: nothing has been typed yet.
  assert.equal(hasUnsavedWork(), false);

  await user.type(screen.getByRole("textbox", { name: /Title/ }), "Draft");
  assert.equal(hasUnsavedWork(), true, "typed input did not hold the page");

  await user.click(screen.getByRole("button", { name: "Save" }));
  // Not `waitFor`: the save raises a toast, and RTL's polling beside a Radix
  // dismiss timer is what has run `node --test` out of memory here before.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  assert.equal(hasUnsavedWork(), false, "a saved form still holds the page");

  await user.type(screen.getByRole("textbox", { name: /Title/ }), " again");
  assert.equal(hasUnsavedWork(), true);
  view.unmount();
  assert.equal(hasUnsavedWork(), false, "an unmounted form still holds the page");
});

/** Submits a valid form whose save is refused with this. */
async function refusedWith(error: unknown) {
  const user = userEvent.setup({ document });
  renderPanel(
    <SchemaForm
      fields={FIELDS}
      defaultValues={{ title: "A title" }}
      onSubmit={() => {
        throw error;
      }}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  return screen.findByRole("alert");
}

test("a refusal no field is to blame for is said in the form, and the input stays", async () => {
  const refused: AppError = { code: "conflict", status: 409, message: "The period is closed." };
  const alert = await refusedWith(refused);
  assert.match(alert.textContent ?? "", /Not saved/);
  assert.match(alert.textContent ?? "", /The period is closed\./);
  assert.equal((screen.getByLabelText(/Title/) as HTMLInputElement).value, "A title");
});

test("a complaint about a field the form does not have is not lost", async () => {
  const refused: AppError = {
    code: "validation_failed",
    status: 422,
    message: "Invalid",
    fields: { "contact.email": "Taken.", warehouse: "Choose a warehouse." },
  };
  const alert = await refusedWith(refused);
  assert.match(alert.textContent ?? "", /Choose a warehouse\./);
  assert.doesNotMatch(alert.textContent ?? "", /Taken/);
  assert.equal(screen.getByLabelText(/Email/).getAttribute("aria-invalid"), "true");
});

test("an exception's own text never reaches the operator", async () => {
  const alert = await refusedWith(new TypeError("x is not a function"));
  assert.doesNotMatch(alert.textContent ?? "", /not a function/);
});

test("two neighbouring halves share a row, and a third takes its own line", () => {
  const half = (key: string) => ({
    key,
    type: "TEXT",
    label: key,
    required: false,
    width: "half" as const,
  });
  const { container } = renderPanel(
    <SchemaForm
      fields={[half("one"), half("two"), half("three")]}
      onSubmit={() => {}}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );
  const rows = [...container.querySelectorAll(".field-row")];
  assert.equal(rows.length, 1);
  assert.deepEqual(
    [...rows[0]!.children].map((node) => node.getAttribute("data-path")),
    ["one", "two"],
  );
});

test("a form's own section is one card, named by its header, with its fields inside it", () => {
  const view = renderPanel(
    <SchemaForm
      fields={[
        ...FIELDS,
        {
          key: "people",
          type: "GROUP",
          label: "People",
          required: false,
          repeatable: true,
          fields: [{ key: "name", type: "TEXT", label: "Name", required: false }],
        },
      ]}
      defaultValues={{ people: [{ name: "Ann" }] }}
      onSubmit={() => {}}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );
  const section = view.getByRole("group", { name: "Contact" });
  // The header is the card's own first line, not a heading above a box.
  assert.equal(section.firstElementChild?.tagName, "LEGEND");
  assert.match(section.className, /\brounded-surface\b/);
  assert.ok(section.contains(view.getByLabelText(/Email/)));
  // No second box inside it: the section is the card.
  assert.ok(section.querySelector(".rounded-panel") === null);

  // A group of rows keeps a box per row, under a plain legend.
  const rows = view.getByRole("group", { name: "People" });
  assert.doesNotMatch(rows.className, /\brounded-surface\b/);
  assert.ok(rows.querySelector(".rounded-panel")?.contains(view.getByLabelText(/Name/)));
});

test("a switch says its state in words beside it, which only the eye reads", async () => {
  const user = userEvent.setup({ document });
  const view = renderPanel(
    <SchemaForm
      fields={[{ key: "live", type: "BOOLEAN", label: "Live", required: false }]}
      onSubmit={() => {}}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );
  const control = view.getByRole("switch", { name: "Live" });
  const words = view.getByText("Off", { exact: true });
  assert.equal(words.getAttribute("aria-hidden"), "true");
  await user.click(control);
  assert.equal(words.textContent, "On");
  // The switch's own name is its label alone; the words are not read twice.
  assert.equal(control.getAttribute("aria-checked"), "true");
});

test("a radio is an option card named by all it says, its hint included", async () => {
  const user = userEvent.setup({ document });
  const view = renderPanel(
    <SchemaForm
      fields={[
        {
          key: "kind",
          type: "RADIO",
          label: "Kind",
          required: false,
          config: {
            options: [
              { value: "percent", label: "Percent off", description: "Up to 90%" },
              { value: "fixed", label: "Fixed amount off" },
            ],
          },
        },
      ]}
      onSubmit={() => {}}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );
  // The card is the target, and what it shows is its name: the hint is inside
  // the control, so somebody who works by voice can say either line.
  assert.ok(view.getByRole("radio", { name: "Percent off Up to 90%" }));
  const fixed = view.getByRole("radio", { name: "Fixed amount off" });
  await user.click(fixed);
  assert.equal(fixed.getAttribute("aria-checked"), "true");
});

test("a value that misses its pattern is told the shape the field declares", async () => {
  const user = userEvent.setup({ document });
  const view = renderPanel(
    <SchemaForm
      fields={[
        {
          key: "code",
          type: "TEXT",
          label: "Code",
          required: false,
          config: { pattern: "^[A-Z]{2}$", patternMessage: "Two capital letters, like IR." },
        },
      ]}
      onSubmit={() => {}}
      submitLabel="Save"
      successMessage="Saved"
    />,
  );
  await user.type(view.getByLabelText(/Code/), "iran");
  await user.click(view.getByRole("button", { name: "Save" }));
  assert.ok(await view.findByText("Two capital letters, like IR."));
  assert.ok(view.queryByText("This does not match the expected format.") === null);
});

test("a field that comes later opens on its own default, not on nothing", async () => {
  registerBasicFields();
  const sent: unknown[] = [];
  const more: FieldMetadata = { key: "keep", type: "BOOLEAN", label: "Keep", required: false };
  function Form() {
    const [shown, setShown] = React.useState(false);
    return (
      <SchemaForm
        fields={shown ? [FIELDS[0]!, more] : [FIELDS[0]!]}
        defaultValues={{ [FIELDS[0]!.key]: "a@example.test", keep: true }}
        submitLabel="Save"
        successMessage="Saved"
        onChange={() => setShown(true)}
        onSubmit={async (values) => void sent.push(values)}
      />
    );
  }
  renderPanel(<Form />);
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox"), "b");
  assert.equal((await screen.findByRole("switch")).getAttribute("aria-checked"), "true");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal((sent[0] as { keep: boolean }).keep, true));
});
