import assert from "node:assert/strict";
import test from "node:test";

/**
 * The two things reading `modal.tsx` cannot settle.
 *
 * Neither is geometry, and none of the geometry is here: whether a dialog
 * taller than the viewport can still be scrolled to its own top was measured
 * in a browser, because jsdom lays nothing out and would report every rectangle
 * as zero. What a test *can* hold is the structure that fix depends on, and the
 * association that stops a dialog announcing as bare "dialog".
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import {
  Modal,
  ModalBody,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalMedallion,
  ModalMedia,
  ModalTitle,
} from "../../src/components/ui/modal.tsx";

test("a ModalTitle names the dialog, and the id it points at exists", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}}>
      <ModalTitle>Edit personal information</ModalTitle>
      <ModalDescription>Update your details.</ModalDescription>
    </Modal>,
  );

  const dialog = await screen.findByRole("dialog");
  const labelledBy = dialog.getAttribute("aria-labelledby");
  const describedBy = dialog.getAttribute("aria-describedby");

  // A dangling reference is the failure this is really about: it looks named
  // and announces as nothing.
  assert.ok(labelledBy, "the dialog carries an aria-labelledby");
  assert.equal(document.getElementById(labelledBy)?.textContent, "Edit personal information");
  assert.ok(describedBy);
  assert.equal(document.getElementById(describedBy)?.textContent, "Update your details.");
});

test("a dialog with neither a title nor ariaLabel is unnamed, which is the defect", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}}>
      <p>Body with no heading.</p>
    </Modal>,
  );

  const dialog = await screen.findByRole("dialog");

  /*
   * Radix 1.1.23 ships `WarningProvider` as a function that returns its
   * children, so the dev-time "DialogContent requires a DialogTitle" warning
   * is gone and the console stays clean while the dialog announces as bare
   * "dialog". `e2e:a11y` cannot see it either — it runs wcag2a/aa and axe tags
   * `aria-dialog-name` as best-practice.
   *
   * So this asserts the gap rather than papering over it: it is what makes the
   * four call sites this commit names a real fix rather than a tidy-up, and it
   * will fail loudly if a later change starts naming a dialog by accident.
   */
  assert.equal(dialog.getAttribute("aria-labelledby"), null);
  assert.equal(dialog.getAttribute("aria-label"), null);
});

test("ariaLabel names a dialog that renders no title", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}} ariaLabel="Event details">
      <p>Body with no heading.</p>
    </Modal>,
  );

  const dialog = await screen.findByRole("dialog");
  assert.equal(dialog.getAttribute("aria-label"), "Event details");
});

test("the close button is outside the region that scrolls", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}} ariaLabel="Dialog">
      <p>Body</p>
    </Modal>,
  );

  const dialog = await screen.findByRole("dialog");
  const close = screen.getByRole("button", { name: "Close" });
  const scroller = dialog.querySelector(".overflow-y-auto");

  assert.ok(scroller, "the dialog has a scrolling region");
  assert.ok(scroller.contains(screen.getByText("Body")), "the body is inside it");
  /*
   * The close button is absolutely positioned, so putting it inside the
   * scrolling region would send it up and out of view the moment a long
   * dialog was scrolled — visible only to somebody scrolling a real dialog on
   * a real screen. This is the half of that fix a test can hold.
   */
  assert.equal(scroller.contains(close), false, "the close button is not inside it");
});

test("Escape closes", async () => {
  const user = userEvent.setup();
  let closed = false;
  const screen = renderPanel(
    <Modal
      isOpen
      onClose={() => {
        closed = true;
      }}
      ariaLabel="Dialog"
    >
      <p>Body</p>
    </Modal>,
  );

  await screen.findByRole("dialog");
  await user.keyboard("{Escape}");
  assert.equal(closed, true);
});

/* ---- the sections layout ------------------------------------------------ */

test("a ModalHeader names the dialog, and the id it points at exists", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}} layout="sections">
      <ModalHeader title="Connect the calendar" description="One sentence." />
      <ModalBody>body</ModalBody>
      <ModalFooter>footer</ModalFooter>
    </Modal>,
  );

  const dialog = await screen.findByRole("dialog");
  const labelledBy = dialog.getAttribute("aria-labelledby");
  const describedBy = dialog.getAttribute("aria-describedby");

  assert.ok(labelledBy);
  assert.equal(document.getElementById(labelledBy)?.textContent, "Connect the calendar");
  assert.ok(describedBy);
  assert.equal(document.getElementById(describedBy)?.textContent, "One sentence.");
});

test("an ariaLabel beside a title is dropped rather than left unread", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}} layout="sections" ariaLabel="A second name">
      <ModalHeader title="The visible heading" />
    </Modal>,
  );

  const dialog = await screen.findByRole("dialog");

  /*
   * Accessible-name computation gives `aria-labelledby` precedence, so keeping
   * both would leave a string that is written, translated and maintained and
   * never once read aloud. The name a screen reader announces and the name a
   * person can see have to be the same words.
   */
  assert.equal(dialog.getAttribute("aria-label"), null);
  const labelledBy = dialog.getAttribute("aria-labelledby");
  assert.ok(labelledBy);
  assert.equal(document.getElementById(labelledBy)?.textContent, "The visible heading");
});

test("the medallion is decoration, and says nothing to a screen reader", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}} layout="sections">
      <ModalHeader
        title="Saved"
        medallion={<ModalMedallion tone="success">glyph</ModalMedallion>}
      />
    </Modal>,
  );

  await screen.findByRole("dialog");
  const medallion = screen.getByText("glyph");
  assert.equal(medallion.getAttribute("aria-hidden"), "true");
});

test("sections are not wrapped in the bare layout's scroller", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}} layout="sections">
      <ModalHeader title="Heading" />
      <ModalBody scroll>body</ModalBody>
      <ModalFooter>footer</ModalFooter>
    </Modal>,
  );

  const dialog = await screen.findByRole("dialog");
  const scrollers = dialog.querySelectorAll(".overflow-y-auto");

  /*
   * Exactly one, and it is the body. Wrapping the sections the way `bare` does
   * would put the header and the footer inside the scroller, which is the one
   * thing pinning them is for — and it would look right until the content was
   * long enough to scroll.
   */
  assert.equal(scrollers.length, 1);
  assert.equal(scrollers[0].textContent, "body");
});

test("a header reserves for the close button only while there is one", async () => {
  const withButton = renderPanel(
    <Modal isOpen onClose={() => {}} layout="sections">
      <ModalHeader title="Heading" />
    </Modal>,
  );
  const reserved = (await withButton.findByText("Heading")).closest("div")?.parentElement;
  assert.ok(reserved?.className.includes("pe-18"));

  withButton.unmount();

  const withoutButton = renderPanel(
    <Modal isOpen onClose={() => {}} layout="sections" showCloseButton={false}>
      <ModalHeader title="Heading" />
    </Modal>,
  );
  const bare = (await withoutButton.findByText("Heading")).closest("div")?.parentElement;
  assert.equal(bare?.className.includes("pe-18"), false);
});

test("a media band above the header takes the reservation with it", async () => {
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}} layout="sections">
      <ModalMedia>band</ModalMedia>
      <ModalHeader title="Heading" />
    </Modal>,
  );

  const header = (await screen.findByText("Heading")).closest("div")?.parentElement;
  // `ModalMedia` reports itself upwards; this proves the report arrives, which
  // is a different failure from the rule being wrong.
  assert.equal(header?.className.includes("pe-18"), false);
});

test("a footer action runs from the keyboard, not only from a mouse", async () => {
  const user = userEvent.setup();
  let ran = false;
  const screen = renderPanel(
    <Modal isOpen onClose={() => {}} layout="sections" showCloseButton={false}>
      <ModalHeader title="Heading" />
      <ModalFooter layout="fill">
        <button type="button" onClick={() => (ran = true)}>
          Do it
        </button>
      </ModalFooter>
    </Modal>,
  );

  await screen.findByRole("dialog");
  await user.tab();
  assert.equal(document.activeElement?.textContent, "Do it");
  await user.keyboard("{Enter}");

  /*
   * Held here rather than in a browser on purpose. The browser harness
   * dispatches `keydown`/`keyup` through CDP without the native activation
   * that turns Enter on a focused button into a click, so the footer looked
   * dead to the keyboard when it is not — the same class of lie as
   * `user.click` being a mouse. A real browser and jsdom both synthesise the
   * click; only the harness in between does not.
   */
  assert.equal(ran, true);
});
