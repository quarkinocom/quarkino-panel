import assert from "node:assert/strict";
import test from "node:test";

/**
 * A scroller a keyboard can reach says what it is.
 *
 * Every one of these was a `<div>` with `tabindex="0"` and nothing else — a
 * tab stop a screen reader lands on and announces as nothing, or as everything
 * inside it. Each is held here as a region with its own translated name, and
 * each conditional one as nothing at all when it does not scroll.
 */
import * as React from "react";
import { screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { scrollRegion, scrollRegionWhen } from "../../src/components/ui/scroll-region.ts";
import { ScrollArea } from "../../src/components/ui/scroll-area.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
  TableScroll,
} from "../../src/components/ui/table.tsx";
import { CodeBlock } from "../../src/components/ui/code-block.tsx";
import { Carousel, CarouselSlide } from "../../src/components/ui/carousel.tsx";
import { PopoverBody } from "../../src/components/ui/popover.tsx";
import { ModalBody } from "../../src/components/ui/modal.tsx";

const region = (name: string | RegExp) => screen.getByRole("region", { name });

/**
 * The regions inside what was rendered. `renderPanel` mounts the toast
 * viewport, which is itself a `region` with `tabindex="-1"`, outside the
 * container — so a query over the whole document finds it. And the result is
 * compared as a count, never as an element: node:assert inspecting a jsdom
 * node on failure walks the whole window and runs the process out of memory.
 */
const regionsIn = (container: HTMLElement) => container.querySelectorAll("[role='region']").length;
const stopsIn = (container: HTMLElement) => container.querySelectorAll("[tabindex]").length;

test("the helper: a stop, a region and a name — or nothing, when it does not scroll", () => {
  assert.deepEqual(scrollRegion("Users"), { tabIndex: 0, role: "region", "aria-label": "Users" });
  assert.deepEqual(scrollRegionWhen(false, "Users"), {});
});

test("ScrollArea's viewport is a region named by what it scrolls", () => {
  const view = renderPanel(
    <ScrollArea label="Result for each record">
      <p>Row</p>
    </ScrollArea>,
  );
  assert.equal(region("Result for each record").getAttribute("tabindex"), "0");
  view.unmount();
});

test("TableScroll is a region named by its table, or a plain box when it is not a stop", () => {
  const table = (
    <Table>
      <TableBody>
        <TableRow>
          <TableCell>Cell</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
  const focusable = renderPanel(<TableScroll label="Users">{table}</TableScroll>);
  assert.equal(region("Users").getAttribute("tabindex"), "0");
  focusable.unmount();

  const plain = renderPanel(
    <TableScroll label="Users" focusable={false}>
      {table}
    </TableScroll>,
  );
  // Not a stop, and so not a landmark either.
  assert.equal(regionsIn(plain.container), 0);
  assert.equal(stopsIn(plain.container), 0);
  plain.unmount();
});

test("CodeBlock is named by its label, or by its caption when it has only that", () => {
  const labelled = renderPanel(<CodeBlock label="Example" code="const a = 1;" />);
  assert.equal(region("Example").getAttribute("tabindex"), "0");
  labelled.unmount();
  const captioned = renderPanel(<CodeBlock caption="proxy.ts" code="const a = 1;" />);
  assert.equal(region("proxy.ts").getAttribute("tabindex"), "0");
  captioned.unmount();
});

test("a carousel's track is a region named for its deck, in both languages", () => {
  for (const [locale, name] of [
    ["en", "Screenshots: slides"],
    ["fa", "Screenshots: اسلایدها"],
  ] as const) {
    const view = renderPanel(
      <Carousel label="Screenshots">
        <CarouselSlide>One</CarouselSlide>
        <CarouselSlide>Two</CarouselSlide>
      </Carousel>,
      { locale },
    );
    assert.equal(region(name).getAttribute("tabindex"), "0");
    view.unmount();
  }
});

test("a surface's body is a region only while it scrolls", () => {
  const scrolling = renderPanel(
    <>
      <PopoverBody scroll>Long</PopoverBody>
      <ModalBody scroll>Long</ModalBody>
    </>,
  );
  assert.equal(screen.getAllByRole("region", { name: "Content" }).length, 2);
  scrolling.unmount();

  const fitting = renderPanel(
    <>
      <PopoverBody>Short</PopoverBody>
      <ModalBody>Short</ModalBody>
    </>,
  );
  assert.equal(regionsIn(fitting.container), 0);
  assert.equal(stopsIn(fitting.container), 0);
  fitting.unmount();
});
