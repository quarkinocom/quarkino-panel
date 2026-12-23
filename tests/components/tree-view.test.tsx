/** A branch that is read when it is opened: what is seen, heard and reached by key. */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import * as React from "react";

import { TreeView } from "../../src/components/ui/tree-view.tsx";
import type { TreeNode } from "../../src/lib/tree/model.ts";
import { renderPanel } from "../support/render.tsx";

afterEach(cleanup);

const press = (key: string) => fireEvent.keyDown(screen.getByRole("tree"), { key });
const item = (name: string) => screen.getByRole("treeitem", { name });
/** The item the arrows are on. */
const active = () =>
  document.getElementById(screen.getByRole("tree").getAttribute("aria-activedescendant")!)!
    .textContent;

/** A tree whose one branch goes through `answers`, one for each time it is asked for. */
function Late({ answers, asked }: { answers: readonly Partial<TreeNode>[]; asked: string[] }) {
  const [answer, setAnswer] = React.useState<Partial<TreeNode>>({});
  return (
    <>
      <TreeView
        nodes={[
          { id: "a", label: "Asia", lazy: true, ...answer },
          { id: "b", label: "Europe" },
        ]}
        label="Places"
        onExpand={(id) => {
          asked.push(id);
          setAnswer({});
        }}
      />
      <button type="button" onClick={() => setAnswer(answers[asked.length - 1]!)}>
        Answer
      </button>
    </>
  );
}
const answer = () => fireEvent.click(screen.getByRole("button", { name: "Answer" }));

test("a lazy branch opens from the keyboard and says that it is on its way", () => {
  const asked: string[] = [];
  renderPanel(<Late answers={[{ children: [{ id: "i", label: "Iran" }] }]} asked={asked} />);
  assert.equal(item("Asia").getAttribute("aria-expanded"), "false");
  assert.equal(item("Asia").getAttribute("aria-busy"), null);

  press("ArrowRight");
  assert.deepEqual(asked, ["a"]);
  assert.equal(item("Asia").getAttribute("aria-expanded"), "true");
  assert.equal(item("Asia").getAttribute("aria-busy"), "true");
  assert.ok(item("Loading…"));
  assert.ok(screen.getByText("Loading what is in Asia."));

  // Waiting on the row that goes away does not send the operator to the top.
  press("ArrowRight");
  assert.equal(active(), "Loading…");
  answer();
  assert.equal(active(), "Asia");
  assert.equal(item("Asia").getAttribute("aria-busy"), null);
  assert.ok(item("Iran"));
  assert.ok(screen.getByText("1 item in Asia."));
});

test("a branch that failed is tried again with Enter, and with a click", () => {
  const asked: string[] = [];
  const failed = { failed: "Not now." };
  renderPanel(<Late answers={[failed, failed, { children: [] }]} asked={asked} />);
  press("ArrowRight");
  answer();
  assert.ok(screen.getByText("Asia could not be read. Not now."));

  press("ArrowDown");
  assert.equal(active(), "Not now. Try again");
  press("Enter");
  assert.deepEqual(asked, ["a", "a"]);
  assert.ok(item("Loading…"));
  answer();
  fireEvent.click(item("Not now. Try again"));
  assert.deepEqual(asked, ["a", "a", "a"]);

  // Read at last, and there is nothing in it: that is said too.
  answer();
  assert.ok(item("Nothing in here"));
  assert.ok(screen.getByText("There is nothing in Asia."));
  assert.equal(item("Asia").getAttribute("aria-expanded"), "true");
});

test("the row that says so is not something to select", () => {
  const chosen: string[] = [];
  renderPanel(
    <TreeView
      nodes={[{ id: "a", label: "Asia", lazy: true }]}
      label="Places"
      defaultExpanded={["a"]}
      onSelect={(id) => chosen.push(id)}
    />,
  );
  fireEvent.click(item("Loading…"));
  press("Enter");
  assert.deepEqual(chosen, []);
});

test("a node's icon is hidden, and its meta sits at the end and is read as its description", () => {
  renderPanel(
    <TreeView
      nodes={[
        { id: "a", label: "Asia" },
        { id: "b", label: "Europe" },
      ]}
      label="Places"
      renderIcon={(node) => <svg data-testid={`icon-${node.id}`} />}
      renderMeta={(node) => (node.id === "a" ? "Continent · 48 inside" : null)}
    />,
  );
  const asia = item("Asia");
  assert.equal(screen.getByTestId("icon-a").parentElement!.getAttribute("aria-hidden"), "true");
  const meta = document.getElementById(asia.getAttribute("aria-describedby")!)!;
  assert.equal(meta.textContent, "Continent · 48 inside");
  assert.ok(asia.contains(meta));
  // The name is what the row shows: the meta is kept out of it, not a label
  // that leaves visible words out.
  assert.equal(meta.getAttribute("aria-hidden"), "true");
  assert.equal(asia.getAttribute("aria-label"), null);
  // A node with no meta has no description, and its name is its own words.
  const europe = item("Europe");
  assert.equal(europe.getAttribute("aria-describedby"), null);
  assert.equal(europe.getAttribute("aria-label"), null);
});
