import { listIpBlocks, listLoginAttempts } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { FormDialogBinding, ListBinding, PageBinding } from "@/lib/pages/binding";

import { readUserAgent } from "../my-account/user-agent";
import { AttemptDialog } from "./AttemptDialog";
import { BlockPage } from "./BlockPage";
import {
  ATTEMPTS,
  makerChip,
  resultChip,
  signalChips,
  stateChip,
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
  rowId: ({ id }) => id,
  rowName: targetOf,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    who: { value: targetOf },
    by: { value: makerChip },
    n: { value: ({ offenceCount }) => offenceCount, sort: "offenceCount" },
    reason: { value: ({ reason }) => reason },
    ends: { value: ({ expiresAt }) => expiresAt, sort: "expiresAt" },
  },
  filters: {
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
  },
};

const text = (value: unknown) => String(value ?? "").trim();

/** An address or a range, v4 or v6. The server checks a range and takes any address. */
const OCTET = "(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)";
export const TARGET = `^(?:${OCTET}(?:\\.${OCTET}){3}|[0-9a-fA-F]*:[0-9a-fA-F:.]*)(?:/\\d{1,3})?$`;

const block: FormDialogBinding<Partial<Attempt & Block> | undefined> = {
  kind: "form",
  fields: {
    cidr: {
      name: "target",
      errors: ["address", "cidr"],
      rules: { minLength: 3, maxLength: 49, pattern: TARGET },
    },
    expiresAt: { name: "expiresAt" },
    reason: { name: "reason", rules: { maxLength: 500 } },
    note: { name: "note", rules: { maxLength: 1000 } },
  },
  // Opened from an attempt or from an earlier block, it starts from what that was about.
  initial: (about) => ({ target: about?.ipAddress ?? about?.cidr ?? "" }),
  request: (values) => {
    const target = text(values.target);
    return {
      body: {
        ...(target.includes("/") ? { cidr: target } : { address: target }),
        expiresAt: String(values.expiresAt),
        reason: text(values.reason),
        note: text(values.note) || null,
      } satisfies Body<"createIpBlock">,
    };
  },
};

const lift: FormDialogBinding<Block> = {
  kind: "form",
  fields: { note: { name: "note", rules: { maxLength: 1000 } } },
  request: ({ note }, _page, { id }) => ({
    params: { id },
    // Left out, the block keeps the note it has.
    body: (text(note) ? { note: text(note) } : {}) satisfies Body<"liftIpBlock">,
  }),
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
    "block-this-address": { when: ({ ipAddress }: Attempt) => Boolean(ipAddress) },
  },
  dialogs: { block, lift, attempt: { kind: "custom", Component: AttemptDialog } },
};
