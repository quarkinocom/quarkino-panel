import assert from "node:assert/strict";
import test from "node:test";

/**
 * The queue behind `useToast`, and the two behaviours an earlier issue added to it.
 *
 * A pending toast has no timer — it ends when its outcome arrives or when the
 * operator puts it away — and the closure `pending()` returns must end *its
 * own* report, exactly once, however many times it is called. Both are the
 * kind of ordering fault jsdom can hold; what it cannot hold — the enter and
 * exit motion, the swipe, the announcement — is the browser step's.
 *
 * The action-click test pins a Radix behaviour this component relies on
 * rather than implements: `Toast.Action` composes `onClose` into the click,
 * so a clicked Undo cannot be clicked twice. The Sonner source this was
 * audited against makes that an opt-in flag defaulting to off, which is how
 * an undo double-fires; if a Radix upgrade ever stops closing on action,
 * this is the test that says so.
 */
import * as React from "react";
import { act, fireEvent, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { useToast, type ToastApi } from "../../src/components/ui/toast.tsx";

function Raise({ onReady }: { onReady: (toast: ToastApi) => void }) {
  const toast = useToast();
  React.useEffect(() => {
    onReady(toast);
  }, [toast, onReady]);
  return null;
}

/** Render the provider stack and hand back the hook's return value. */
function mountToast() {
  let api: ToastApi | undefined;
  renderPanel(
    <Raise
      onReady={(toast) => {
        api = toast;
      }}
    />,
  );
  assert.ok(api, "useToast never delivered an api");
  return api;
}

/**
 * Let the clock run, the repo's idiom for it.
 *
 * Deliberately not `waitFor`: a Radix dismiss timer firing inside RTL's
 * polling loop drives this suite out of memory rather than failing — sixty
 * seconds and a heap limit, on the shipped component as well as on this
 * branch, so it is the harness rather than the queue. Advancing the clock
 * inside `act` and then asserting once says the same thing in a form that
 * terminates.
 */
const elapse = (ms: number) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

test("a raised toast shows its title, description and a labelled dismiss", async () => {
  const toast = mountToast();

  act(() => {
    toast({ variant: "success", title: "Published", description: "Everyone can see it." });
  });

  assert.ok(screen.getAllByText("Published").length > 0);
  assert.ok(screen.getAllByText("Everyone can see it.").length > 0);
  // The close control carries the translated name, not a bare ×.
  const dismiss = screen.getByRole("button", { name: "Dismiss" });

  fireEvent.click(dismiss);
  await elapse(0);
  assert.equal(screen.queryByText("Published"), null);
});

test("a pending toast outlives an expiring one and carries no timer", async () => {
  const toast = mountToast();

  act(() => {
    toast.pending({ title: "Uploading the export" });
    toast({ variant: "success", title: "Copied", duration: 40 });
  });

  // The timed toast leaves on its own; the pending one is still standing
  // after it — which is the whole difference between the two.
  await elapse(120);
  assert.equal(screen.queryByText("Copied"), null);
  assert.ok(screen.getAllByText("Uploading the export").length > 0);
});

test("the settle closure ends its own report, idempotently, and no other", async () => {
  const toast = mountToast();

  let raised: (() => void) | undefined;
  act(() => {
    raised = toast.pending({ title: "Moving the records" });
    toast.pending({ title: "Rebuilding the index" });
  });
  assert.ok(raised);
  const settleFirst = raised;

  act(() => settleFirst());
  await elapse(0);
  assert.equal(screen.queryByText("Moving the records"), null);
  assert.ok(screen.getAllByText("Rebuilding the index").length > 0);

  // A second call — the catch block after the operator already dismissed,
  // say — must not throw and must not touch the surviving report.
  act(() => settleFirst());
  assert.ok(screen.getAllByText("Rebuilding the index").length > 0);
});

test("clicking the action dismisses the toast, so an undo has one shot", async () => {
  const toast = mountToast();
  let undone = 0;

  act(() => {
    toast({
      variant: "success",
      title: "Archived",
      action: { label: "Undo", onClick: () => (undone += 1) },
    });
  });

  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  assert.equal(undone, 1);
  await elapse(0);
  assert.equal(screen.queryByText("Archived"), null);
});

/** The cards on screen, by title, oldest first. */
const titles = () =>
  [...document.querySelectorAll('li[data-state="open"]')].map((node) =>
    ["One", "Two", "Three", "Four", "Five", "Waiting"].find((title) =>
      node.textContent?.includes(title),
    ),
  );
const closeAllButton = () =>
  [...document.querySelectorAll("button")].find((node) =>
    /^Close all/.test(node.textContent ?? ""),
  );

test("at most three cards stand, and the oldest leaves first", async () => {
  const toast = mountToast();
  act(() => {
    for (const title of ["One", "Two", "Three", "Four", "Five"]) toast({ title });
  });
  await elapse(0);
  assert.deepEqual(titles(), ["Three", "Four", "Five"]);
});

test("a pending card is never the one the cap puts away", async () => {
  const toast = mountToast();
  act(() => {
    toast.pending({ title: "Waiting" });
    for (const title of ["One", "Two", "Three"]) toast({ title });
  });
  await elapse(0);
  assert.deepEqual(titles(), ["Waiting", "Two", "Three"]);
});

test("toast() returns an id that dismiss() puts away, and nothing else", async () => {
  const toast = mountToast();
  let first = -1;
  act(() => {
    first = toast({ title: "One" });
    toast({ title: "Two" });
  });
  assert.equal(typeof first, "number");
  act(() => toast.dismiss(first));
  await elapse(0);
  assert.deepEqual(titles(), ["Two"]);
  // Idempotent, and quiet for an id that has gone.
  act(() => toast.dismiss(first));
  act(() => toast.dismiss(9999));
  assert.deepEqual(titles(), ["Two"]);
});

test("dismissAll() puts every card away, a pending one included", async () => {
  const toast = mountToast();
  act(() => {
    toast.pending({ title: "Waiting" });
    toast({ title: "One" });
  });
  act(() => toast.dismissAll());
  await elapse(0);
  assert.deepEqual(titles(), []);
});

test("Close all appears from two cards up, outside every toast, and counts them", async () => {
  const toast = mountToast();
  act(() => {
    toast({ title: "One" });
  });
  await elapse(0);
  assert.equal(closeAllButton(), undefined, "one card has its own Dismiss");

  act(() => {
    toast({ title: "Two" });
  });
  await elapse(0);
  const button = closeAllButton();
  assert.ok(button);
  assert.equal(button.textContent, "Close all (2)");
  // Not inside a toast and not inside the list Radix announces from.
  assert.equal(button.closest("li"), null);
  assert.equal(button.closest("ol"), null);
  // After the viewport's region in the document, so the next Tab after the
  // oldest card reaches it.
  const region = button.parentElement?.previousElementSibling;
  assert.equal(region?.getAttribute("role"), "region");

  fireEvent.click(button);
  await elapse(0);
  assert.deepEqual(titles(), []);
});

test("the region and the per-toast label are the panel's words, not Radix's English", async () => {
  const toast = mountToast();
  act(() => {
    toast({ title: "One" });
  });
  await elapse(0);
  assert.equal(
    document.querySelector('[role="region"]')?.getAttribute("aria-label"),
    "Notifications (F8)",
  );
});
