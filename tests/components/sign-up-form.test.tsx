import assert from "node:assert/strict";
import test from "node:test";

/**
 * The sign-up form.
 *
 * It had no `method` and no handler, so pressing its button submitted it by
 * GET to its own address and put the visitor's name and email in the URL.
 * Now it sends to the panel's own `/api/auth/register`, and what comes back
 * lands on the fields it names.
 *
 * This file is where the form is held rather than a browser suite, because the
 * base ships with self-registration switched off: `/signup` answers 404, and
 * `e2e/auth.spec.ts` holds that instead.
 */
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import SignUpForm from "../../src/components/auth/SignUpForm.tsx";

const AGREEMENT = {
  termsUrl: "https://example.test/terms",
  privacyUrl: "https://example.test/privacy",
};

const render = () => renderPanel(<SignUpForm agreement={AGREEMENT} />);
const formOf = (container: HTMLElement) => container.querySelector("form")!;
const inputOf = (container: HTMLElement, name: string) =>
  container.querySelector<HTMLInputElement>(`input[name=${name}]`)!;

function submit(container: HTMLElement) {
  const event = new Event("submit", { bubbles: true, cancelable: true });
  act(() => {
    formOf(container).dispatchEvent(event);
  });
  return event;
}

/** The request and its `.json()` are two hops; drain both. */
async function settle() {
  for (let hop = 0; hop < 3; hop++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

function fill(container: HTMLElement, overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    firstName: "Sara",
    lastName: "Ahmadi",
    email: "sara@example.test",
    password: "a long passphrase",
    ...overrides,
  };
  for (const [name, value] of Object.entries(values)) {
    fireEvent.change(inputOf(container, name), { target: { value } });
  }
  act(() => {
    container.querySelector<HTMLElement>("[role=checkbox]")!.click();
  });
  return values;
}

/** The route's answer, and every request the form made. */
function answer(status: number, body: unknown) {
  const calls: { url: string; body: unknown }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  return { calls, restore: () => (globalThis.fetch = original) };
}

test("the form posts, and its submission never leaves the page", () => {
  const { container } = render();
  // Before hydration there is no handler, and the method is all that stands
  // between a submission and a query string.
  assert.equal(formOf(container).getAttribute("method"), "post");
  assert.equal(submit(container).defaultPrevented, true);
});

test("one button submits the form, and nothing else in it does", () => {
  const { container } = render();
  const buttons = [...formOf(container).querySelectorAll("button")];
  assert.equal(buttons.filter((button) => button.getAttribute("type") === "submit").length, 1);
  assert.deepEqual(
    buttons.filter((button) => !button.getAttribute("type")),
    [],
  );
});

test("every field names what it is to the browser's autofill", () => {
  const { container } = render();
  const tokens = Object.fromEntries(
    [...container.querySelectorAll<HTMLInputElement>("input[name]:not([type=checkbox])")]
      .filter((input) => input.getAttribute("aria-hidden") !== "true")
      .map((input) => [input.name, input.getAttribute("autocomplete")]),
  );
  assert.deepEqual(tokens, {
    firstName: "given-name",
    lastName: "family-name",
    email: "email",
    password: "new-password",
  });
});

test("the agreement links the two documents it names, in a new tab", () => {
  const { container } = render();
  const links = [...container.querySelectorAll<HTMLAnchorElement>("form a[href]")];
  assert.deepEqual(
    links.map((link) => [link.getAttribute("href"), link.target, link.rel]),
    [
      [AGREEMENT.termsUrl, "_blank", "noopener noreferrer"],
      [AGREEMENT.privacyUrl, "_blank", "noopener noreferrer"],
    ],
  );
  // A new tab is said, not only done.
  for (const link of links) assert.match(link.textContent ?? "", /opens in a new tab/);
});

test("an empty form says what is missing, the agreement included, and sends nothing", () => {
  const { calls, restore } = answer(201, {});
  try {
    const { container } = render();
    submit(container);
    const invalid = [...container.querySelectorAll("[aria-invalid=true]")].map(
      (el) => el.getAttribute("name") ?? el.getAttribute("role"),
    );
    assert.deepEqual(invalid.sort(), ["checkbox", "email", "firstName", "lastName", "password"]);
    assert.deepEqual(calls, []);
  } finally {
    restore();
  }
});

test("a filled form with the box unticked is refused on the agreement alone", () => {
  const { container } = render();
  fill(container);
  // `fill` ticks the box; untick it.
  act(() => {
    container.querySelector<HTMLElement>("[role=checkbox]")!.click();
  });
  submit(container);
  const invalid = [...container.querySelectorAll("[aria-invalid=true]")];
  assert.equal(invalid.length, 1);
  assert.equal(invalid[0]!.getAttribute("role"), "checkbox");
});

test("a valid form is sent to the panel's own route, as the four fields and nothing else", async () => {
  const { calls, restore } = answer(400, { error: { code: "X", message: "", status: 400 } });
  try {
    const { container } = render();
    const values = fill(container, { firstName: "  Sara  " });
    submit(container);
    await settle();
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, "/api/auth/register");
    // Names are trimmed; a password is sent exactly as typed.
    assert.deepEqual(calls[0]!.body, { ...values, firstName: "Sara" });
  } finally {
    restore();
  }
});

test("a field the server refuses is said beside that field, and nothing typed is lost", async () => {
  const { restore } = answer(400, {
    error: {
      code: "BAD_REQUEST",
      message: "password must be at least 6 characters.",
      status: 400,
      fields: { password: "must NOT have fewer than 6 characters" },
    },
  });
  try {
    const { container } = render();
    const values = fill(container, { password: "abc" });
    submit(container);
    await settle();

    const password = inputOf(container, "password");
    assert.equal(password.getAttribute("aria-invalid"), "true");
    const described = password.getAttribute("aria-describedby") ?? "";
    assert.match(
      described
        .split(" ")
        .map((id) => container.ownerDocument.getElementById(id)?.textContent ?? "")
        .join(" "),
      /fewer than 6 characters/,
    );
    // Above the form, only a pointer to the field, not the backend's English.
    assert.equal(
      container.querySelector("[role=alert]")?.textContent,
      "Check the fields marked below.",
    );
    for (const [name, value] of Object.entries(values)) {
      assert.equal(inputOf(container, name).value, value, `${name} was cleared`);
    }
  } finally {
    restore();
  }
});

test("an address that already has an account is said beside the email, not above the form", async () => {
  const { restore } = answer(409, {
    error: { code: "CONFLICT", message: "User already exists", status: 409 },
  });
  try {
    const { container } = render();
    const values = fill(container);
    submit(container);
    await settle();

    const email = inputOf(container, "email");
    assert.equal(email.getAttribute("aria-invalid"), "true");
    assert.match(container.textContent ?? "", /already has an account/);
    // Not the backend's English, and not a second copy of it in an alert.
    assert.equal(container.querySelector("[role=alert]"), null);
    assert.equal(email.value, values.email);
  } finally {
    restore();
  }
});

test("a failure that names no field is said once, above the form", async () => {
  const { restore } = answer(503, {
    error: { code: "BACKEND_NOT_CONFIGURED", message: "", status: 503 },
  });
  try {
    const { container } = render();
    fill(container);
    submit(container);
    await settle();
    assert.match(
      container.querySelector("[role=alert]")?.textContent ?? "",
      /No backend is configured/,
    );
  } finally {
    restore();
  }
});
