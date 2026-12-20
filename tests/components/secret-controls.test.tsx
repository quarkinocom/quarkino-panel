import assert from "node:assert/strict";
import test from "node:test";

/**
 * The three secret shapes, each held to what protects the secret rather
 * than to how it looks.
 */
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { sampleLongSecret, sampleSecret } from "../../src/catalog/fixtures.ts";
import { secretFieldCell } from "../../src/catalog/cells/SecretField.tsx";
import { secretRevealCell } from "../../src/catalog/cells/SecretReveal.tsx";
import { secretFieldEntry } from "../../src/catalog/entries/SecretField.ts";
import { secretRevealEntry } from "../../src/catalog/entries/SecretReveal.ts";
import { SecretField, withSecret } from "../../src/components/ui/secret-field.tsx";
import { Modal } from "../../src/components/ui/modal.tsx";
import { SecretOnce } from "../../src/components/ui/secret-once.tsx";
import { SecretReveal } from "../../src/components/ui/secret-reveal.tsx";

const SECRET = "s3cr3t-value-for-a-test";

/** Every attribute value in a subtree, so a value in a `title` cannot hide. */
function attributes(root: ParentNode): string[] {
  return [...root.querySelectorAll("*")].flatMap((element) =>
    [...element.attributes].map((attribute) => `${attribute.name}=${attribute.value}`),
  );
}

const settle = () =>
  act(async () => {
    for (let hop = 0; hop < 5; hop++) await Promise.resolve();
  });

/* ---- Write-only ---------------------------------------------------------- */

test("an untouched write-only secret is absent from the payload, not empty", () => {
  // The criterion that protects a password: `""` on these endpoints erases it.
  const payload = withSecret({ host: "mail.example.test", pass: "stale" }, "pass", undefined);
  assert.deepEqual(payload, { host: "mail.example.test" });
  assert.equal("pass" in payload, false);
  assert.deepEqual(withSecret({ host: "h" }, "pass", "new"), { host: "h", pass: "new" });
});

function Controlled({ onValue }: { onValue: (value: string | undefined) => void }) {
  const [value, setValue] = React.useState<string | undefined>(undefined);
  return (
    <SecretField
      stored
      value={value}
      onChange={(next) => {
        setValue(next);
        onValue(next);
      }}
    />
  );
}

test("typing replaces, and emptying the box or pressing keep goes back to keeping", () => {
  const seen: (string | undefined)[] = [];
  const { container, getByRole } = renderPanel(<Controlled onValue={(v) => seen.push(v)} />);
  const input = container.querySelector("input")!;
  assert.equal(input.value, "", "what is stored is never in the page");
  assert.match(container.textContent ?? "", /A value is stored/);

  fireEvent.change(input, { target: { value: "new-one" } });
  assert.match(container.textContent ?? "", /will replace the stored value/);
  fireEvent.change(input, { target: { value: "" } });
  fireEvent.change(input, { target: { value: "again" } });
  act(() => getByRole("button", { name: "Keep the stored value" }).click());

  assert.deepEqual(seen, ["new-one", undefined, "again", undefined]);
  assert.equal(input.value, "");
  // The status line is part of the field's description, not only on screen.
  const described = input.getAttribute("aria-describedby") ?? "";
  assert.ok(
    described
      .split(" ")
      .some((id) => /stored/.test(document.getElementById(id)?.textContent ?? "")),
  );
});

/* ---- Reveal -------------------------------------------------------------- */

test("revealing is a request made only when asked, and the value lands in text alone", async () => {
  let asked = 0;
  const { container, getByRole } = renderPanel(
    <SecretReveal
      label="Connection password"
      reveal={async () => {
        asked += 1;
        return SECRET;
      }}
    />,
  );
  assert.equal(asked, 0);
  assert.doesNotMatch(container.innerHTML, new RegExp(SECRET));

  act(() => getByRole("button", { name: "Reveal Connection password" }).click());
  await settle();
  assert.equal(asked, 1);
  assert.equal(container.querySelector("code")?.textContent, SECRET);
  // Nowhere that persists or is announced as a name: no title, no aria-label,
  // no data attribute, no href.
  assert.deepEqual(
    attributes(container).filter((attribute) => attribute.includes(SECRET)),
    [],
  );

  act(() => getByRole("button", { name: /Hide/ }).click());
  assert.doesNotMatch(container.innerHTML, new RegExp(SECRET), "hiding keeps it in the DOM");
});

test("a 403 is drawn as a refusal with nothing to retry; anything else offers a retry", async () => {
  const refused = renderPanel(
    <SecretReveal
      label="Key"
      reveal={() => Promise.reject({ code: "FORBIDDEN", message: "", status: 403 })}
    />,
  );
  act(() => refused.getByRole("button", { name: "Reveal Key" }).click());
  await settle();
  assert.match(refused.container.textContent ?? "", /not allowed to see this value/);
  assert.equal(refused.container.querySelector("button"), null);

  let attempts = 0;
  const failed = renderPanel(
    <SecretReveal
      label="Key"
      reveal={() => {
        attempts += 1;
        return attempts === 1
          ? Promise.reject({ code: "INTERNAL", message: "", status: 500 })
          : Promise.resolve(SECRET);
      }}
    />,
  );
  act(() => failed.getByRole("button", { name: "Reveal Key" }).click());
  await settle();
  assert.match(failed.container.textContent ?? "", /could not be fetched/);
  act(() => failed.getByRole("button", { name: "Reveal Key" }).click());
  await settle();
  assert.equal(failed.container.querySelector("code")?.textContent, SECRET);
});

test("leaving while the request is in flight cancels it", async () => {
  let signal: AbortSignal | null = null;
  const { getByRole, unmount } = renderPanel(
    <SecretReveal
      label="Key"
      reveal={(given) => {
        signal = given;
        return new Promise(() => {});
      }}
    />,
  );
  act(() => getByRole("button", { name: "Reveal Key" }).click());
  await settle();
  unmount();
  assert.equal((signal as AbortSignal | null)?.aborted, true);
});

/* ---- Shown once ---------------------------------------------------------- */

test("shown once: Escape and a click outside do nothing, and the way out is deliberate", async () => {
  let done = 0;
  const { getByRole } = renderPanel(
    <SecretOnce secret={SECRET} title="Token created" onDone={() => (done += 1)} />,
  );
  const dialog = getByRole("dialog");
  assert.match(dialog.textContent ?? "", new RegExp(SECRET));
  assert.deepEqual(
    attributes(dialog).filter((attribute) => attribute.includes(SECRET)),
    [],
  );
  // No close button, and Escape is refused.
  assert.equal(dialog.querySelector('button[aria-label="Close"]'), null);
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent.pointerDown(document.body);
  await settle();
  assert.ok(document.querySelector('[role="dialog"]'), "the dialog closed");

  // Done without the acknowledgement is refused through the field.
  act(() => getByRole("button", { name: "Done" }).click());
  assert.equal(done, 0);
  assert.equal(getByRole("checkbox").getAttribute("aria-invalid"), "true");

  act(() => getByRole("checkbox").click());
  act(() => getByRole("button", { name: "Done" }).click());
  assert.equal(done, 1);
});

test("a modal that is not dismissible refuses Escape and has no close button; the default takes both", async () => {
  // The premise first, so the refusal below is Modal's and not a no-op onClose.
  for (const dismissible of [true, false]) {
    let closed = 0;
    const { getByRole, unmount } = renderPanel(
      <Modal isOpen onClose={() => (closed += 1)} dismissible={dismissible} ariaLabel="Test">
        <p>Body</p>
      </Modal>,
    );
    const dialog = getByRole("dialog");
    const closeButtons = dialog.querySelectorAll("button").length;
    fireEvent.keyDown(dialog, { key: "Escape" });
    await settle();
    assert.equal(closed, dismissible ? 1 : 0, `dismissible=${dismissible}`);
    assert.equal(
      closeButtons,
      dismissible ? 1 : 0,
      `close buttons with dismissible=${dismissible}`,
    );
    unmount();
  }
});

test("every catalogue cell of the secret controls shows the secret masked, so no baseline records one", () => {
  // The visual suite photographs these cells as loaded; nothing presses Reveal.
  // So what a baseline can hold is exactly what renders here.
  for (const [entry, cell] of [
    [secretRevealEntry, secretRevealCell],
    [secretFieldEntry, secretFieldCell],
  ] as const) {
    for (const state of entry.states) {
      const { container, unmount } = renderPanel(
        <>{cell({ state, variant: {}, t: (key) => key })}</>,
      );
      for (const secret of [sampleSecret, sampleLongSecret]) {
        assert.doesNotMatch(container.innerHTML, new RegExp(secret), `${entry.name} · ${state}`);
      }
      unmount();
    }
  }
});
