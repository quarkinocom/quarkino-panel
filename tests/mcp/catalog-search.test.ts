/**
 * The catalogue's **judgement**, as a table of queries.
 *
 * The suite beside this one tests the protocol, which is the part that breaks
 * loudly. What has now failed twice is the part that breaks quietly: the earlier
 * first ranker answered "spreadsheet macro recorder" with four confident
 * components, and the earlier name tier answered `a` with five. Both shipped
 * because every existing assertion asked *does this query find X* and none
 * asked *does this query find nothing*, or *does it find X and not Y*.
 *
 * So the shape here is a table rather than a set of cases: a query, what it
 * must contain, and what it must not. `refutes` is the half that carries the
 * defect — an answer is wrong by what it includes far more often than by what
 * it leaves out, and nothing in this repository was looking at that.
 *
 * One spawn for the whole table. The server is stateless between calls apart
 * from its index cache, and a process per row would be a stopwatch.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { converse, HANDSHAKE, call, textOf, namesIn } from "./server.ts";

interface Query {
  /** What is being asked, in the words somebody would actually type. */
  query: string;
  /** Why this row is in the table. */
  because: string;
  /** Entries the answer must name. */
  expects?: string[];
  /** Entries the answer must not name. */
  refutes?: string[];
  /** The answer must be empty, and must say so in words. */
  nothing?: boolean;
}

const TABLE: Query[] = [
  {
    query: "a",
    because:
      "One letter, and it used to be a complete query: `name.startsWith` scored 90 with no length guard, and 90 cleared the coverage rule outright.",
    nothing: true,
  },
  {
    query: "for a to in it",
    because:
      "Nothing but stopwords, and every one of them used to be a name prefix — for/FormField, to/Toast, in/Input, it/Item.",
    nothing: true,
  },
  {
    query: "spreadsheet macro recorder",
    because:
      "The original case: three real words for something this base does not have. The keyword tier used to match in both directions and answered with four components.",
    nothing: true,
  },
  {
    query: "a way to pick one of several options",
    because:
      "The tool's own documented example, and the regression that matters — a fix that silenced plain-language querying would show up here first.",
    expects: ["Select", "Combobox", "RadioGroup", "NativeSelect", "ToggleGroup"],
  },
  {
    query: "interactive shell terminal for a container",
    because:
      "A real need this base cannot meet. What is left is the vocabulary meaning something else — `shell` and `container` are literally keywords here — which is the floor of a lexical ranker rather than a defect. The five entries that arrived for `a` are what had to go.",
    refutes: ["Accordion", "Alert", "AspectRatio", "AuditTimeline", "Avatar", "FormField"],
  },
  {
    query: "clipboard",
    because:
      "One word, and the entry that answers it best keeps it in a *phrase* — CopyableValue's keyword is `clipboard cell`, which exact array membership could never reach.",
    expects: ["CopyableValue", "CopyButton"],
  },
  {
    query: "identity of a record with an avatar",
    because:
      "RecordIdentity is one of four entries whose keywords are **all** phrases, so its own name was the only way in — and the name is what somebody about to rebuild it does not know.",
    expects: ["RecordIdentity"],
  },
  {
    query: "grouped figures",
    because: "FigureStack, another of the four. Its keywords are phrases end to end.",
    expects: ["FigureStack"],
  },
  {
    query: "table",
    because:
      "`SortableList` used to answer this, because `table` is inside `Sor|table|List`. A fragment of a name is corroboration now, not a naming hit.",
    expects: ["Table", "DataTable"],
    refutes: ["SortableList"],
  },
  {
    query: "tab",
    because:
      "Three letters, and a real one. It reaches Tabs through the keyword `tabs`, because a plural and its singular are stemmed on both sides of the comparison rather than only on the query's.",
    expects: ["Tabs"],
  },
  {
    query: "breadcrumbs",
    because:
      "The same normalisation pointed the other way: the entry is singular, the query is not.",
    expects: ["Breadcrumb"],
  },
  {
    query: "show a background job failed",
    because:
      "A plain-language query the tool is for. It used to answer with five entries from `a` before the two that were right; the ranking is the assertion, so ErrorState must be in the answer at all.",
    expects: ["ErrorState"],
    refutes: ["Accordion", "AspectRatio", "AuditTimeline", "Avatar"],
  },
  {
    query: "a tree of permissions",
    because:
      "One strong word out of four, and the answer is correct. It is the row that refuses a coverage rule scaled to query length — the rule that would have emptied the container query above also empties this one.",
    expects: ["TreeView", "PermissionMatrix"],
  },
];

test("the catalogue answers what it has, and says so when it has nothing", async () => {
  const replies = await converse([
    HANDSHAKE,
    ...TABLE.map((row, index) => call(index + 2, "catalog_search", { query: row.query })),
  ]);

  const failures: string[] = [];
  for (const [index, row] of TABLE.entries()) {
    const text = textOf(replies, index + 2);
    const names = namesIn(text);
    const said = names.length > 0 ? names.join(", ") : "nothing";

    if (row.nothing) {
      if (names.length > 0) failures.push(`"${row.query}" should find nothing, found ${said}`);
      // An empty answer has to read as an answer. An agent that reads "no
      // results" as "the tool is broken" builds the component anyway, which is
      // the one outcome this whole surface exists to prevent.
      if (!/this base has no component for it/.test(text)) {
        failures.push(`"${row.query}" answered empty without saying so in words`);
      }
    }
    for (const expected of row.expects ?? []) {
      if (!names.includes(expected)) {
        failures.push(`"${row.query}" should find ${expected}, found ${said}`);
      }
    }
    for (const refuted of row.refutes ?? []) {
      if (names.includes(refuted)) {
        failures.push(`"${row.query}" should not find ${refuted}, found ${said}`);
      }
    }
  }

  // Every row reported at once. A table that stops at the first disagreement
  // hides how far a ranker change has moved things, which is the question
  // being asked when one is edited.
  assert.deepEqual(failures, [], `\n${failures.join("\n")}\n`);
});

test("every row of the table says why it is there", () => {
  // The table is the argument as much as the assertion: a row somebody cannot
  // read the reason for is a row the next person deletes to make a change go
  // green.
  for (const row of TABLE) {
    assert.ok(row.because.length > 40, `"${row.query}" has no reason written on it`);
    assert.ok(
      row.nothing || (row.expects?.length ?? 0) > 0 || (row.refutes?.length ?? 0) > 0,
      `"${row.query}" asserts nothing`,
    );
  }
});
