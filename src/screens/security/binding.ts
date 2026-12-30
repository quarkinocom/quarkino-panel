import { listIpBlocks, listLoginAttempts } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { FormDialogBinding, ListBinding, PageBinding } from "@/lib/pages/binding";

import { readUserAgent } from "../my-account/user-agent";
import { fixedTabs } from "../saved-views";
import { AttemptDialog } from "./AttemptDialog";
import { AttemptsKept } from "./AttemptsKept";
import { blockFields } from "./block-fields";
import { BlockDialog } from "./BlockDialog";
import { BlockPage } from "./BlockPage";
import {
  ATTEMPTS,
  EVERY_ACTION,
  makerChip,
  resultChip,
  signalChips,
  stateOf,
  targetOf,
  type Attempt,
  type Block,
  methodLabel,
} from "./security";
import { SecurityOverview } from "./SecurityOverview";
import { Thresholds } from "./Thresholds";

const blocks: ListBinding<Block> = {
  kind: "list",
  operation: listIpBlocks,
  savedViews: fixedTabs("ip_blocks", listIpBlocks, {
    "live-blocks": { active: "true" },
    "past-blocks": { active: "false" },
    system: { createdByKind: "SYSTEM" },
    operator: { createdByKind: "OPERATOR" },
  }),
  rowId: ({ id }) => id,
  rowName: targetOf,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    who: { value: targetOf },
    act: {
      value: ({ action }, { words }) => (action === EVERY_ACTION ? words("every-action") : action),
    },
    by: { value: makerChip },
    n: { value: ({ offenceCount }) => offenceCount, sort: "offenceCount" },
    reason: { value: ({ reason }) => reason },
    ends: { value: ({ expiresAt }) => expiresAt, sort: "expiresAt" },
  },
  filters: {
    action: { key: "action", choices: blockFields.action!.choices! },
    created: { key: "created", range: true },
    "made-by": {
      key: "createdByKind",
      options: ({ words }) => [
        { value: "SYSTEM", label: words("system") },
        { value: "OPERATOR", label: words("operator") },
      ],
    },
    ends: {
      key: "active",
      options: ({ words }) => [
        { value: "true", label: words("live-blocks") },
        { value: "false", label: words("past-blocks") },
      ],
    },
  },
};

const attempts: ListBinding<Attempt> = {
  kind: "list",
  ...ATTEMPTS,
  operation: listLoginAttempts,
  savedViews: fixedTabs("login_attempts", listLoginAttempts, {
    failed: { success: "false" },
    admin: { context: "admin" },
    customer: { context: "customer" },
  }),
  searchAs: "email",
  counts: [
    { words: "count-attempts" },
    { words: "count-admin", filters: { context: "admin" } },
    { words: "count-failed", filters: { success: "false" } },
  ],
  columns: {
    at: { value: ({ at }) => at, sort: "createdAt" },
    e: { value: ({ email }) => email },
    r: { value: resultChip },
    m: { value: ({ method }, { words }) => methodLabel(method, words) },
    ip: { value: ({ ipAddress }) => ipAddress },
    ua: { value: ({ userAgent }) => readUserAgent(userAgent).browser },
    sig: { value: signalChips },
  },
  filters: {
    result: {
      key: "success",
      options: ({ words }) => [
        { value: "true", label: words("succeeded") },
        { value: "false", label: words("failed") },
      ],
    },
    where: {
      key: "context",
      options: ({ words }) => [
        { value: "admin", label: words("admin") },
        { value: "customer", label: words("customer") },
      ],
    },
    when: { key: "created", range: true },
  },
  Above: AttemptsKept,
};

const text = (value: unknown) => String(value ?? "").trim();

const lift: FormDialogBinding<Block> = {
  kind: "form",
  fields: { note: { name: "note", rules: { maxLength: 1000 } } },
  request: ({ note }, _page, { id }) => ({
    params: { id },
    // Left out, the block keeps the note it has.
    body: (text(note) ? { note: text(note) } : {}) satisfies Body<"liftIpBlock">,
  }),
  overtaken: ["ip_block.already_lifted"],
};

export const binding: PageBinding = {
  views: {
    overview: { kind: "custom", Component: SecurityOverview },
    blocks,
    block: { kind: "custom", Component: BlockPage },
    attempts,
    policies: { kind: "custom", Component: Thresholds },
  },
  actions: {
    "lift-the-block": { when: (one: Block) => stateOf(one) === "active" },
    // The row keeps the short form: this is for matching it with a server's own log.
    "copy-the-full-hash": { copies: ({ addressHash }: Block) => addressHash ?? null },
    "block-this-address": { when: ({ ipAddress }: Attempt) => Boolean(ipAddress) },
  },
  dialogs: {
    block: { kind: "custom", Component: BlockDialog },
    // Its second question, which it asks itself.
    blockWide: { kind: "custom", Component: BlockDialog },
    lift,
    attempt: { kind: "custom", Component: AttemptDialog },
  },
};
