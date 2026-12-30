import type { FieldBinding, FieldBindings, FieldChoice, Reading } from "@/lib/pages/binding";
import type { FormGroup } from "@/lib/pages/PageForm";
import type { PageField } from "@/lib/pages/schema";

import { CATEGORIES, handlerName, PHASES, phaseOf, type Phase, type Workflow } from "./workflow";

/** The titles are keys here, and the forms say them. */
export const STATE_GROUPS: readonly FormGroup[] = [
  {
    id: "name",
    title: "words.group.name",
    fields: [
      {
        id: "key",
        kind: "text",
        label: "words.field.key",
        help: "words.field.key-help",
        required: true,
        ltr: true,
        width: "half",
      },
      {
        id: "name",
        kind: "text",
        label: "words.field.name",
        help: "words.field.name-help",
        required: true,
        width: "half",
      },
      {
        id: "category",
        kind: "select",
        label: "words.field.category",
        help: "words.field.category-help",
        required: true,
      },
    ],
  },
  {
    id: "flags",
    title: "words.group.flags",
    description: "words.group.flags-help",
    fields: [
      { id: "paid", kind: "toggle", label: "words.field.paid", help: "words.field.paid-help" },
      {
        id: "fulfilled",
        kind: "toggle",
        label: "words.field.fulfilled",
        help: "words.field.fulfilled-help",
      },
      { id: "stock", kind: "toggle", label: "words.field.stock" },
      {
        id: "terminal",
        kind: "toggle",
        label: "words.field.terminal",
        help: "words.field.terminal-help",
      },
      {
        id: "initial",
        kind: "toggle",
        label: "words.field.initial",
        help: "words.field.initial-help",
      },
      { id: "entry", kind: "toggle", label: "words.field.entry", help: "words.field.entry-help" },
      { id: "visible", kind: "toggle", label: "words.field.visible" },
    ],
  },
];

/** It names the record in every write, and so it can never be another. */
const key: FieldBinding = {
  name: "key",
  createOnly: true,
  rules: { maxLength: 64, pattern: "^[a-z][a-z0-9_]*$" },
};

export const stateBindings: FieldBindings = {
  key,
  name: { name: "name", rules: { maxLength: 120 } },
  category: {
    name: "category",
    options: ({ words }) =>
      CATEGORIES.map((one) => ({ value: one, label: words(`category.${one}`) })),
  },
  paid: { name: "paid" },
  fulfilled: { name: "fulfilled" },
  stock: { name: "stockCommitted" },
  terminal: { name: "isTerminal" },
  initial: { name: "isInitial" },
  entry: { name: "isEntry" },
  visible: { name: "customerVisible" },
};

const phaseField = (id: string, label: string): PageField => ({ id, kind: "multiselect", label });

export const MOVE_GROUPS: readonly FormGroup[] = [
  {
    id: "path",
    title: "words.group.path",
    fields: [
      {
        id: "key",
        kind: "text",
        label: "words.field.key",
        help: "words.field.key-help",
        required: true,
        ltr: true,
        width: "half",
      },
      { id: "label", kind: "text", label: "words.field.label", required: true, width: "half" },
      { id: "from", kind: "select", label: "words.field.from", required: true, width: "half" },
      { id: "to", kind: "select", label: "words.field.to", required: true, width: "half" },
    ],
  },
  {
    id: "who",
    title: "words.group.who",
    fields: [
      { id: "admin", kind: "toggle", label: "words.field.admin" },
      { id: "customer", kind: "toggle", label: "words.field.customer" },
      {
        id: "capability",
        kind: "text",
        label: "words.field.capability",
        help: "words.field.capability-help",
        ltr: true,
        width: "half",
      },
      {
        id: "auto",
        kind: "number",
        label: "words.field.auto",
        help: "words.field.auto-help",
        width: "half",
      },
      { id: "sort", kind: "number", label: "words.field.sort", width: "half" },
    ],
  },
  {
    id: "does",
    title: "words.group.does",
    description: "words.group.does-help",
    fields: [
      phaseField("guards", "words.field.guards"),
      phaseField("pre", "words.field.pre"),
      phaseField("effects", "words.field.effects"),
      {
        id: "post",
        kind: "tags",
        label: "words.field.post",
        help: "words.field.post-help",
        ltr: true,
      },
    ],
  },
];

/** What the server lists for each phase, and what a move names already. */
function offeredIn(
  { effects, transitions }: Workflow,
  reading: Reading,
): Record<Phase, FieldChoice[]> {
  const named = {
    guard: transitions.flatMap(({ guardKeys }) => guardKeys ?? []),
    pre: transitions.flatMap(({ preEffectKeys }) => preEffectKeys ?? []),
    effect: transitions.flatMap(({ effectKeys }) => effectKeys ?? []),
    post: transitions.flatMap(({ postEffectKeys }) => postEffectKeys ?? []),
  } satisfies Record<Phase, string[]>;
  const inPhase = (phase: Phase) =>
    [
      ...new Set([
        ...effects.flatMap((one) => (one.key && phaseOf(one) === phase ? [one.key] : [])),
        ...named[phase],
      ]),
    ].map((value) => ({ value, label: handlerName(value, reading) }));
  return Object.fromEntries(PHASES.map((phase) => [phase, inPhase(phase)])) as Record<
    Phase,
    FieldChoice[]
  >;
}

export function moveBindings(
  workflow: Workflow,
  states: FieldChoice[],
  reading: Reading,
): FieldBindings {
  const offered = offeredIn(workflow, reading);
  return {
    key,
    label: { name: "label", rules: { maxLength: 160 } },
    from: { name: "fromKey", options: () => states },
    to: { name: "toKey", options: () => states },
    admin: { name: "allowAdmin" },
    customer: { name: "allowCustomer" },
    capability: { name: "requiredCapability", rules: { maxLength: 64 } },
    auto: { name: "autoAfterMinutes", rules: { min: 1, max: 525_600 } },
    sort: { name: "sortOrder", rules: { min: 0, max: 10_000 } },
    guards: { name: "guardKeys", options: () => offered.guard },
    pre: { name: "preEffectKeys", options: () => offered.pre },
    effects: { name: "effectKeys", options: () => offered.effect },
    post: { name: "postEffectKeys" },
  };
}
