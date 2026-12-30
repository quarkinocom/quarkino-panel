/** Who is followed, and what is known of who is writing or looking until it lapses. */
import assert from "node:assert/strict";
import test from "node:test";

import { attentionOf, noticed, topicsOf } from "../../src/screens/helpdesk/live.ts";

const agent = {
  organizationId: "org_1",
  userId: "usr_me",
  departments: [{ id: "dep_a" }, { id: "dep_b" }],
} as Parameters<typeof topicsOf>[0];
const nothing = { requesterUntil: 0, typing: {}, looking: [], lookingUntil: 0 };

test("an operator follows their own topic, their queues and what is open", () => {
  assert.deepEqual(topicsOf(undefined, "cnv_1"), []);
  assert.deepEqual(topicsOf(agent, "cnv_1"), [
    "helpdesk.agent:org_1_usr_me",
    "helpdesk.desk:cnv_1",
    "helpdesk.deskLive:cnv_1",
    "helpdesk.queue:org_org_1",
    "helpdesk.queue:dep_a",
    "helpdesk.queue:dep_b",
  ]);
  const many = {
    ...agent!,
    departments: Array.from({ length: 30 }, (_, at) => ({ id: `d${at}` })),
  };
  assert.equal(topicsOf(many as typeof agent, "cnv_1").length, 16);
});

test("a typing lapses by itself, and nobody is told of themselves", () => {
  const asked = noticed(
    nothing,
    { name: "typing", data: { side: "requester", userId: null, active: true } },
    1_000,
  );
  assert.equal(attentionOf(asked, "usr_me", 2_000).requesterTyping, true);
  assert.equal(attentionOf(asked, "usr_me", 8_000).requesterTyping, false);

  const seen = noticed(
    nothing,
    { name: "viewers", data: { viewing: ["usr_me", "usr_sara"], typing: [] } },
    1_000,
  );
  assert.deepEqual(attentionOf(seen, "usr_me", 2_000).looking, ["usr_sara"]);
  assert.deepEqual(attentionOf(seen, "usr_me", 40_000).looking, []);
  const writing = noticed(
    seen,
    { name: "typing", data: { side: "agent", userId: "usr_sara", active: true, target: "note" } },
    2_000,
  );
  assert.deepEqual(attentionOf(writing, "usr_me", 3_000), {
    requesterTyping: false,
    looking: ["usr_sara"],
    typing: ["usr_sara"],
  });
});
