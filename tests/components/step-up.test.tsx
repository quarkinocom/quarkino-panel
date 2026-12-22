import assert from "node:assert/strict";
import test from "node:test";

/**
 * Step-up over a form: what the operator typed survives the dialog, the
 * same payload runs again once the grant is held, and a refusal is a retry with
 * the server's own terms rather than a way out.
 */
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { StepUpProvider } from "../../src/components/common/StepUpProvider.tsx";
import { StepUpDialogView } from "../../src/components/ui/step-up.tsx";
import { ApiProvider } from "../../src/lib/api/react/ApiProvider.tsx";
import { useApiMutation } from "../../src/lib/api/react/hooks.ts";
import type {
  StepUpAdapter,
  StepUpOutcome,
  StepUpPasskey,
} from "../../src/lib/api/react/step-up.ts";
import type { ApiClient } from "../../src/lib/api/transport.ts";

const STEP_UP = { code: "FORBIDDEN", message: "Step up first", status: 403 };
const api = { adapterName: "fixture" } as unknown as ApiClient;

const settle = () =>
  act(async () => {
    for (let hop = 0; hop < 5; hop++) await new Promise((resolve) => setTimeout(resolve, 5));
  });

/** A screen with a half-filled form whose save needs a step-up. */
function Screen({
  save,
  onOuterSubmit,
  onOutcome,
}: {
  save: (name: string) => Promise<string>;
  onOuterSubmit: () => void;
  onOutcome: (outcome: "success" | "error") => void;
}) {
  const [name, setName] = React.useState("");
  const mutation = useApiMutation({ resource: "records", invalidate: "none" }, save, {
    // On the mutation rather than on `mutate`, so they still fire once the
    // screen has gone — which is the case the last test is about.
    onSuccess: () => onOutcome("success"),
    onError: () => onOutcome("error"),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onOuterSubmit();
        mutation.mutate(name);
      }}
    >
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button type="submit">Save</button>
      {mutation.isSuccess && <p>Saved {mutation.data}</p>}
      {mutation.isError && <p>Failed</p>}
    </form>
  );
}

function mount(
  exchange: StepUpAdapter["exchange"],
  failures = 1,
  factor: StepUpAdapter["factor"] = "code",
  withAdapter = true,
  passkey?: StepUpPasskey,
) {
  const payloads: string[] = [];
  const outcomes: string[] = [];
  let outer = 0;
  let left = failures;
  const adapter: StepUpAdapter = {
    factor,
    required: (error) => error === STEP_UP,
    exchange,
    ...(passkey ? { passkey } : {}),
  };
  const result = renderPanel(
    <ApiProvider client={api}>
      <StepUpProvider adapter={withAdapter ? adapter : null}>
        <Screen
          save={async (name) => {
            payloads.push(name);
            if (left-- > 0) throw STEP_UP;
            return name;
          }}
          onOuterSubmit={() => (outer += 1)}
          onOutcome={(outcome) => outcomes.push(outcome)}
        />
      </StepUpProvider>
    </ApiProvider>,
  );
  return { ...result, payloads, outcomes, outerSubmits: () => outer };
}

test("the form beneath survives, the same payload runs again, and the dialog's submit stays in the dialog", async () => {
  const proofs: unknown[] = [];
  const view = mount(async (proof) => {
    proofs.push(proof);
    return { granted: true };
  });
  const name = view.getByLabelText("Name") as HTMLInputElement;
  fireEvent.change(name, { target: { value: "Half-typed record" } });
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();

  const dialog = view.getByRole("dialog");
  assert.match(dialog.textContent ?? "", /What you entered is kept/);
  // Beneath the dialog, the form is still mounted and still holds its input.
  assert.equal(name.isConnected, true);
  assert.equal(name.value, "Half-typed record");

  const code = view.getByLabelText(/Authentication or recovery code/) as HTMLInputElement;
  fireEvent.change(code, { target: { value: " 123456 " } });
  fireEvent.submit(code.form!);
  await settle();

  assert.deepEqual(proofs, [{ code: "123456" }], "the code is sent trimmed, once");
  assert.equal(view.outerSubmits(), 1, "the dialog's submit reached the form beneath");
  assert.deepEqual(view.payloads, ["Half-typed record", "Half-typed record"]);
  assert.equal(view.queryByRole("dialog"), null);
  assert.match(view.container.textContent ?? "", /Saved Half-typed record/);
  assert.equal(name.value, "Half-typed record");
});

test("cancelling fails the action through the screen's own error path and keeps the input", async () => {
  const view = mount(async () => ({ granted: true }));
  const name = view.getByLabelText("Name") as HTMLInputElement;
  fireEvent.change(name, { target: { value: "Kept" } });
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  act(() => view.getByRole("button", { name: "Cancel" }).click());
  await settle();

  assert.equal(view.queryByRole("dialog"), null);
  assert.deepEqual(view.payloads, ["Kept"], "nothing ran again");
  assert.match(view.container.textContent ?? "", /Failed/);
  assert.equal(name.value, "Kept");
});

test("a refusal clears the factor, says how many attempts are left, and counts the wait down", async () => {
  const refusal: StepUpOutcome = {
    granted: false,
    error: { code: "TOO_MANY_REQUESTS", message: "", status: 429, retryAfterSeconds: 30 },
    attemptsLeft: 2,
  };
  let exchanges = 0;
  const view = mount(async () => {
    exchanges += 1;
    return refusal;
  });
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  const code = view.getByLabelText(/Authentication or recovery code/) as HTMLInputElement;
  fireEvent.change(code, { target: { value: "000000" } });
  fireEvent.submit(code.form!);
  await settle();

  const dialog = view.getByRole("dialog");
  assert.equal(code.value, "", "a wrong factor is not left in the box");
  assert.match(dialog.textContent ?? "", /That did not match\. Try again\. 2 attempts left\./);
  assert.equal(code.getAttribute("aria-invalid"), "true");
  const confirm = view.getByRole("button", {
    name: /Try again in 30 seconds/,
  }) as HTMLButtonElement;
  assert.equal(confirm.disabled, true);

  // Submitting while the wait runs sends nothing.
  fireEvent.change(code, { target: { value: "111111" } });
  fireEvent.submit(code.form!);
  await settle();
  assert.equal(exchanges, 1);
  // And the countdown stops with the dialog: nothing ticks for a closed one.
  view.unmount();
});

test("an exchange that gets no answer says so, and keeps the factor to send again", async () => {
  const view = mount(async () => {
    throw new TypeError("fetch failed");
  });
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  const code = view.getByLabelText(/Authentication or recovery code/) as HTMLInputElement;
  fireEvent.change(code, { target: { value: "123456" } });
  fireEvent.submit(code.form!);
  await settle();

  const text = view.getByRole("dialog").textContent ?? "";
  assert.doesNotMatch(text, /did not match/, "a transport failure is not a wrong code");
  assert.equal(code.value, "123456");
});

test("an empty factor is refused through the field, before anything is sent", async () => {
  let exchanges = 0;
  const view = mount(async () => {
    exchanges += 1;
    return { granted: true };
  });
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  const code = view.getByLabelText(/Authentication or recovery code/) as HTMLInputElement;
  fireEvent.submit(code.form!);
  await settle();
  assert.equal(exchanges, 0);
  assert.match(view.getByRole("dialog").textContent ?? "", /Enter a code\./);
  assert.equal(code.getAttribute("aria-invalid"), "true");
});

test("a lapsed grant says it lapsed; the password factor asks for the password", () => {
  const view = renderPanel(
    <StepUpDialogView
      open
      reason="expired"
      factor="password"
      value=""
      onValueChange={() => {}}
      pending={false}
      problem={null}
      wait={0}
      onSubmit={() => {}}
      onCancel={() => {}}
    />,
  );
  const dialog = view.getByRole("dialog");
  assert.match(dialog.textContent ?? "", /expired before the action ran/);
  const input = view.getByLabelText(/^Password/) as HTMLInputElement;
  assert.equal(input.getAttribute("autocomplete"), "current-password");
});

test("two actions asking at once get one dialog, and one grant runs both again", async () => {
  let exchanges = 0;
  const view = mount(async () => {
    exchanges += 1;
    return { granted: true };
  }, 2);
  fireEvent.change(view.getByLabelText("Name"), { target: { value: "Twice" } });
  // A double submit: both fail, both ask.
  act(() => view.getByRole("button", { name: "Save" }).click());
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  assert.equal(view.getAllByRole("dialog").length, 1);

  const code = view.getByLabelText(/Authentication or recovery code/) as HTMLInputElement;
  fireEvent.change(code, { target: { value: "123456" } });
  fireEvent.submit(code.form!);
  await settle();

  assert.equal(exchanges, 1);
  assert.equal(view.queryByRole("dialog"), null);
  assert.deepEqual(view.payloads, ["Twice", "Twice", "Twice", "Twice"]);
  assert.deepEqual(view.outcomes, ["success", "success"]);
});

test("a gate that goes away while asking answers no, so the action settles rather than hanging", async () => {
  const view = mount(async () => ({ granted: true }));
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  assert.ok(view.getByRole("dialog"));

  view.unmount();
  await settle();
  assert.deepEqual(view.outcomes, ["error"]);
  assert.equal(view.payloads.length, 1, "nothing ran again");
});

test("the factor is read when the dialog asks, because it belongs to whoever is signed in", async () => {
  let twoFactors = false;
  const view = mount(
    async () => ({ granted: false, error: STEP_UP }),
    5,
    () => (twoFactors ? "code" : "password"),
  );
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  assert.ok(view.getByLabelText(/^Password/));
  act(() => view.getByRole("button", { name: "Cancel" }).click());
  await settle();

  twoFactors = true;
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  assert.ok(view.getByLabelText(/Authentication or recovery code/));
});

test("with no adapter the provider is only its children, and the action fails as itself", async () => {
  const view = mount(async () => ({ granted: true }), 1, "code", false);
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  assert.equal(view.queryByRole("dialog"), null);
  assert.deepEqual(view.payloads, [""]);
  assert.deepEqual(view.outcomes, ["error"]);
});

test("a server that wants the other factor is answered with it, not shown as a refusal", async () => {
  const proofs: unknown[] = [];
  const view = mount(
    async (proof) => {
      proofs.push(proof);
      if (proof.code) return { granted: true };
      return {
        granted: false,
        error: { code: "BAD_REQUEST", message: "That code is not right.", status: 400 },
        factor: "code",
      };
    },
    1,
    "password",
  );
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();

  const answer = async (value: string) => {
    const dialog = view.getByRole("dialog");
    fireEvent.change(dialog.querySelector("input")!, { target: { value } });
    fireEvent.submit(dialog.querySelector("form")!);
    await settle();
  };
  await answer("secret");
  const dialog = view.getByRole("dialog");
  assert.match(dialog.textContent ?? "", /Authentication or recovery code/);
  assert.doesNotMatch(dialog.textContent ?? "", /not right/);

  await answer("ABCDE-FGHIJ");
  assert.deepEqual(proofs, [{ password: "secret" }, { code: "ABCDE-FGHIJ" }]);
  assert.deepEqual(view.outcomes, ["success"]);
});

/* ---- A passkey ---------------------------------------------------------- */

const never: StepUpAdapter["exchange"] = async () => {
  throw new Error("the typed factor was not used");
};

test("a passkey is offered beside the code where the adapter offers one, and its grant runs the action again", async () => {
  let proofs = 0;
  const view = mount(never, 1, "code", true, {
    offered: () => true,
    prove: async () => {
      proofs += 1;
      return { granted: true };
    },
  });
  fireEvent.change(view.getByLabelText("Name"), { target: { value: "With a key" } });
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  // The code is still there: a passkey is a second way, not the only one.
  assert.ok(view.getByLabelText(/Authentication or recovery code/));
  act(() => view.getByRole("button", { name: "Use a passkey" }).click());
  await settle();

  assert.equal(proofs, 1);
  assert.equal(view.queryByRole("dialog"), null);
  assert.deepEqual(view.payloads, ["With a key", "With a key"]);
  assert.deepEqual(view.outcomes, ["success"]);
});

test("closing the browser's prompt says nothing and leaves the dialog asking", async () => {
  const view = mount(never, 1, "code", true, {
    offered: () => true,
    prove: async () => null,
  });
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  act(() => view.getByRole("button", { name: "Use a passkey" }).click());
  await settle();

  const dialog = view.getByRole("dialog");
  assert.doesNotMatch(dialog.textContent ?? "", /did not match/);
  const code = view.getByLabelText(/Authentication or recovery code/);
  assert.ok(code.getAttribute("aria-invalid") !== "true");
  assert.ok(!(view.getByRole("button", { name: "Use a passkey" }) as HTMLButtonElement).disabled);
  assert.deepEqual(view.outcomes, []);
});

test("a passkey the server refuses is said in its words, and one not offered is not drawn", async () => {
  const view = mount(never, 1, "code", true, {
    offered: () => true,
    prove: async () => ({
      granted: false,
      error: { code: "BAD_REQUEST", message: "This account has no passkey.", status: 400 },
    }),
  });
  act(() => view.getByRole("button", { name: "Save" }).click());
  await settle();
  act(() => view.getByRole("button", { name: "Use a passkey" }).click());
  await settle();
  assert.match(view.getByRole("dialog").textContent ?? "", /This account has no passkey\./);
  view.unmount();

  const without = mount(never, 1, "code", true, { offered: () => false, prove: async () => null });
  act(() => without.getByRole("button", { name: "Save" }).click());
  await settle();
  assert.ok(without.queryByRole("button", { name: "Use a passkey" }) === null);
});
