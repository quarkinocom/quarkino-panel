/**
 * The search box's keys, its one clear control, and the shortcut it
 * declares and answers. The spinner's 200ms threshold is `useDelayedFlag`'s
 * and is held there.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { SearchInput } from "../../src/components/ui/search-input.tsx";
import { chordMatches } from "../../src/lib/chords.ts";

function Harness({ onSearch, shortcut }: { onSearch?: (v: string) => void; shortcut?: string }) {
  const [value, setValue] = React.useState("");
  return (
    <form onSubmit={() => assert.fail("Enter in a search box must not submit its form")}>
      <SearchInput
        value={value}
        onValueChange={setValue}
        onSearch={onSearch ?? (() => {})}
        aria-label="Search users"
        shortcut={shortcut}
      />
      <input aria-label="Other field" />
    </form>
  );
}

test("Enter searches now, and does not submit the form around it", async () => {
  const searched: string[] = [];
  const user = userEvent.setup();
  renderPanel(<Harness onSearch={(v) => searched.push(v)} />);
  await user.type(screen.getByRole("searchbox", { name: "Search users" }), "ada{Enter}");
  assert.deepEqual(searched, ["ada"]);
});

test("the clear button appears with text, clears, searches and hands the caret back", async () => {
  const searched: string[] = [];
  const user = userEvent.setup();
  renderPanel(<Harness onSearch={(v) => searched.push(v)} />);
  const box = screen.getByRole("searchbox");
  assert.equal(screen.queryByRole("button", { name: "Clear search" }), null);
  await user.type(box, "ada");
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  assert.equal((box as HTMLInputElement).value, "");
  assert.deepEqual(searched, [""]);
  assert.equal(document.activeElement, box);
});

test("Escape clears a box with text, and leaves an empty one's Escape to its container", async () => {
  const user = userEvent.setup();
  let reachedContainer = 0;
  renderPanel(
    <div onKeyDown={(event) => event.key === "Escape" && reachedContainer++}>
      <Harness />
    </div>,
  );
  const box = screen.getByRole("searchbox") as HTMLInputElement;
  await user.type(box, "ada{Escape}");
  assert.equal(box.value, "");
  assert.equal(reachedContainer, 0);
  await user.keyboard("{Escape}");
  assert.equal(reachedContainer, 1);
});

test("a shortcut is declared, drawn while empty, and answered — but not while typing elsewhere", async () => {
  const user = userEvent.setup();
  renderPanel(<Harness shortcut="/" />);
  const box = screen.getByRole("searchbox");
  assert.equal(box.getAttribute("aria-keyshortcuts"), "/");
  assert.ok(box.parentElement?.querySelector("kbd"));

  await user.click(screen.getByRole("textbox", { name: "Other field" }));
  await user.keyboard("/");
  assert.notEqual(document.activeElement, box);

  (document.activeElement as HTMLElement).blur();
  fireEvent.keyDown(document.body, { key: "/" });
  assert.equal(document.activeElement, box);
});

test("a chord matches its own modifiers and no others", () => {
  const press = (
    key: string,
    mods: Partial<Record<"metaKey" | "ctrlKey" | "shiftKey" | "altKey", boolean>> = {},
  ) => ({
    key,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...mods,
  });
  assert.equal(chordMatches(press("/"), "/", false), true);
  assert.equal(chordMatches(press("/", { ctrlKey: true }), "/", false), false);
  assert.equal(chordMatches(press("k", { metaKey: true }), "Mod+K", true), true);
  assert.equal(chordMatches(press("k", { ctrlKey: true }), "Mod+K", true), false);
  assert.equal(chordMatches(press("k", { ctrlKey: true }), "Mod+K", false), true);
  assert.equal(chordMatches(press("K", { ctrlKey: true, shiftKey: true }), "Mod+K", false), false);
  // A printable key reached with Shift on some layouts still counts.
  assert.equal(chordMatches(press("?", { shiftKey: true }), "?", false), true);
});
