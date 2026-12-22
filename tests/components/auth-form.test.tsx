/**
 * The form every secret is typed into: closed until the page is live, and, if
 * the browser ever sends it by itself, sent where nothing can reach an address.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent } from "@testing-library/react";
import { renderToString } from "react-dom/server";

import { AuthForm, NO_SCRIPT_ACTION } from "../../src/components/auth/auth-chrome.tsx";
import { renderPanel } from "../support/render.tsx";

const noop = () => {};

const Fields = () => (
  <>
    <input name="password" type="password" />
    <button type="submit">Send</button>
  </>
);

test("the server's form is closed, and is never sent as a GET", () => {
  const html = renderToString(
    <AuthForm onSubmit={noop}>
      <Fields />
    </AuthForm>,
  );
  assert.match(html, /<form[^>]* method="post"/);
  assert.ok(html.includes(`action="${NO_SCRIPT_ACTION}"`), "a native send would go to the page");
  assert.match(html, /<fieldset[^>]* disabled=""/);
});

test("once it is live it opens, and the page's handler takes the send", () => {
  const sent: boolean[] = [];
  const { container } = renderPanel(
    <AuthForm
      onSubmit={(event) => {
        event.preventDefault();
        sent.push(event.defaultPrevented);
      }}
    >
      <Fields />
    </AuthForm>,
  );
  const fieldset = container.querySelector("fieldset")!;
  assert.equal(fieldset.disabled, false);
  const form = container.querySelector("form")!;
  assert.equal(form.method, "post");
  fireEvent.submit(form);
  assert.deepEqual(sent, [true]);
});
