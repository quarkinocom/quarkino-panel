import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of an earlier issue that can be *wrong* rather than merely drawn.
 *
 * jsdom lays nothing out, so nothing here asks how wide a truncated chip ended
 * up — that is the browser gate's, and the arithmetic behind the tap target
 * lives in `hit-slop.ts` where it is tested without a DOM at all. What is left
 * is a contract with three parts a review would miss: a control that exists
 * only when there is something to remove, a name that cannot go missing, and a
 * refusal that still announces itself.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { Badge, badgeVariants } from "../../src/components/ui/badge.tsx";

const removeControl = (container: HTMLElement) => container.querySelector("button");

test("a badge with nothing to remove contains no control at all", () => {
  /*
   * The property `whenNotToUse` depends on: a badge is read, not pressed, and
   * a plain one has to stay safe to put inside a row that is itself a link.
   * A control rendered and then hidden would be reachable by a keyboard and
   * invalid inside an anchor.
   */
  const view = renderPanel(<Badge>Alpha</Badge>);
  assert.equal(removeControl(view.container), null);
});

test("the remove control is a real button, named by removeLabel", () => {
  const view = renderPanel(
    <Badge onRemove={() => {}} removeLabel="Remove the Alpha filter">
      Alpha
    </Badge>,
  );

  const button = removeControl(view.container);
  assert.ok(button);
  // `type` explicitly, because a bare <button> inside a form submits it — and
  // a chip in a filter bar is inside a form more often than not.
  assert.equal(button.getAttribute("type"), "button");
  assert.equal(button.getAttribute("aria-label"), "Remove the Alpha filter");
  // The glyph says nothing; the label above does. Announcing both is hearing
  // the same chip twice.
  assert.equal(button.querySelector("svg")?.getAttribute("aria-hidden"), "true");
});

test("pressing it calls the handler once, and the badge removes nothing itself", () => {
  let calls = 0;
  const view = renderPanel(
    <Badge onRemove={() => (calls += 1)} removeLabel="Remove">
      Alpha
    </Badge>,
  );

  fireEvent.click(removeControl(view.container)!);
  assert.equal(calls, 1);
  // Still on screen. The list is the caller's, which is what makes an exit
  // animation possible at all — a component cannot animate its own unmount.
  assert.ok(view.container.textContent?.includes("Alpha"));
});

test("the remove control is handed to the caller, because the caller owns the rescue", () => {
  /*
   * Pressing it unmounts it, and the browser drops focus on <body> during the
   * commit — found by walking /catalog/Badge with a keyboard and nothing else.
   * Which control takes over is the list's question, not this one's, so the
   * element goes out rather than a guess going in. `MediaField` and
   * `Pagination` spend it the same way.
   */
  let handed: HTMLButtonElement | null = null;
  const view = renderPanel(
    <Badge
      onRemove={() => {}}
      removeLabel="Remove the Alpha filter"
      removeRef={(node) => {
        handed = node;
      }}
    >
      Alpha
    </Badge>,
  );

  assert.equal(handed, removeControl(view.container));
  assert.equal((handed as unknown as HTMLButtonElement).tagName, "BUTTON");
});

test("a refused removal is announced rather than absent", () => {
  let calls = 0;
  const view = renderPanel(
    <Badge onRemove={() => (calls += 1)} removeLabel="Remove" removeDisabled>
      Alpha
    </Badge>,
  );

  const button = removeControl(view.container);
  assert.ok(button);
  /*
   * Present and disabled, not missing. The two say different things: a chip
   * with no control is one that was never removable, and this one is normally
   * removable and is not right now.
   */
  assert.equal((button as HTMLButtonElement).disabled, true);
  fireEvent.click(button);
  assert.equal(calls, 0);
});

test("the label is its own box, so it is the thing that gives way", () => {
  /*
   * A flex item will not shrink below its content without `min-w-0`, and
   * `text-overflow` needs a box of its own to bite on — the root is the flex
   * container and its text children are anonymous items no declaration can
   * reach. Without both, a chip carrying a record identifier grows past its
   * container and takes the page's horizontal scroll with it.
   */
  const view = renderPanel(<Badge>9f4c8ab2e1d84c07b3a95f2610de44887c1e5a30</Badge>);

  const root = view.container.querySelector("span");
  assert.ok(root);
  assert.match(root.className, /max-w-full/);

  const label = root.querySelector("span");
  assert.ok(label);
  assert.match(label.className, /min-w-0/);
  assert.match(label.className, /truncate/);
});

test("every variant carries a border, so the three are one box", () => {
  /*
   * `outline` needs a real border rather than a ring, because the visual
   * gate's text half records `border-color` and `border-width` and records no
   * `box-shadow` at all — a ring would leave the variant's whole visual
   * identity invisible to it. The consequence is that the other two have to
   * paint one transparent, or a row mixing them is ragged by two pixels.
   */
  for (const variant of ["subtle", "solid", "outline"] as const) {
    assert.match(badgeVariants({ variant }), /(?:^|\s)border(?:\s|$)/);
  }
  assert.match(badgeVariants({ variant: "subtle" }), /border-transparent/);
  assert.match(badgeVariants({ variant: "solid" }), /border-transparent/);
  assert.doesNotMatch(badgeVariants({ variant: "outline" }), /border-transparent/);
});

test("the slots pull in the padding on the side they are on, and only that side", () => {
  // The reason `media` and `removable` are axes rather than call-site
  // overrides: the source needed `pl-1 pr-2.5` by hand for exactly this.
  const plain = badgeVariants({ size: "md" });
  assert.match(plain, /ps-2\.5/);
  assert.match(plain, /pe-2\.5/);

  const leading = badgeVariants({ size: "md", media: true });
  assert.match(leading, /ps-1(?:\s|$)/);
  assert.match(leading, /pe-2\.5/);

  const trailing = badgeVariants({ size: "md", removable: true });
  assert.match(trailing, /ps-2\.5/);
  assert.match(trailing, /pe-1(?:\s|$)/);
});

test("the outline tones are the semantic tier, never a palette step", () => {
  /*
   * An earlier issue took Badge off the un-ported palette and the new variant is the first
   * chance to put it back — the sources it came from paint `border-red-500/25`,
   * `border-amber-300/25` and `border-teal-400/25`, and one of those three is
   * on the list of six that emit no CSS in this repo at all.
   */
  const tones = ["neutral", "info", "progress", "success", "warning", "danger"] as const;
  for (const tone of tones) {
    const classes = badgeVariants({ variant: "outline", tone });
    assert.doesNotMatch(classes, /-\d{2,3}(?:\/|\s|$)/, `${tone} names a palette step`);
    assert.match(classes, /border-(?:border-strong|info|primary|success|warning|danger)/);
  }
});
