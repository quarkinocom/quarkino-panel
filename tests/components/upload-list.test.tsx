/**
 * `UploadList` on its own, without `MediaField` around it. The strip's
 * keyboard and identity are held in `media-strip.test.tsx`, through the field
 * that was their only caller; what is new here is what a screen taking
 * `DropZone` directly gets — a travelling row, a refused row, and controls
 * that exist only when their handler does.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { UploadList, type UploadListItem } from "../../src/components/ui/upload-list.tsx";

const ROWS: UploadListItem[] = [
  { id: "a", name: "cover.png", size: 148_320, kind: "IMAGE" },
  { id: "b", name: "export.csv", progress: 0.42 },
  { id: "c", name: "photo.heic", error: "Files in the HEIC format cannot go here." },
];

test("with no handlers, nothing on the list offers a change", () => {
  renderPanel(<UploadList items={ROWS.slice(0, 1)} />);
  assert.equal(screen.queryAllByRole("button").length, 0);
});

test("a travelling file draws its bar and cannot be removed; a refused one says why and can be dismissed", () => {
  renderPanel(<UploadList items={ROWS} onRemove={() => {}} />);
  const bar = screen.getByRole("progressbar", { name: "Uploading export.csv" });
  assert.equal(bar.getAttribute("aria-valuenow"), "42");
  assert.equal(screen.queryByRole("button", { name: "Remove export.csv" }), null);
  assert.ok(screen.getByText("Files in the HEIC format cannot go here."));
  assert.ok(screen.getByRole("button", { name: "Dismiss photo.heic" }));
  assert.ok(screen.getByRole("button", { name: "Remove cover.png" }));
});

test("the arrows are only for settled rows, and only when there are two", () => {
  const { rerender } = renderPanel(<UploadList items={ROWS} onMove={() => {}} />);
  assert.equal(screen.queryByRole("button", { name: /Move/ }), null);
  rerender(
    <UploadList
      items={[ROWS[0]!, { id: "d", name: "diagram.jpg", size: 90_100 }]}
      onMove={() => {}}
    />,
  );
  assert.equal(screen.getAllByRole("button", { name: /Move/ }).length, 4);
});

test("removing the last row hands focus to the fallback and is announced", async () => {
  function Harness() {
    const [items, setItems] = React.useState<UploadListItem[]>(ROWS.slice(0, 1));
    const picker = React.useRef<HTMLButtonElement>(null);
    return (
      <>
        <UploadList
          items={items}
          onRemove={(id) => setItems((current) => current.filter((item) => item.id !== id))}
          fallbackFocus={picker}
        />
        <button ref={picker} type="button">
          Add files
        </button>
      </>
    );
  }
  const user = userEvent.setup();
  const { container } = renderPanel(<Harness />);
  await user.click(screen.getByRole("button", { name: "Remove cover.png" }));
  assert.equal(document.activeElement, screen.getByRole("button", { name: "Add files" }));
  // The live region outlives the list, or the last removal is the one nobody hears.
  assert.equal(container.querySelector("[aria-live]")?.textContent, "cover.png removed.");
});
