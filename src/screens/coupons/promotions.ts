import * as React from "react";

import {
  getCouponRulebook,
  listCouponRulebooks,
  listCoupons,
  listSavedViews,
  updateCouponRulebook,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import type {
  Chip,
  ChoiceSource,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { modelOf, readRules, writeRules } from "./rules";
import { COUPON_RULES } from "./rules-control";

/**
 * Promotions: a set of rules written as a draft and published as a version that
 * never changes, with one code or hundreds behind it. Saving the draft changes
 * nobody; publishing is what every newly typed code is judged by.
 */
type Listed = Row<"listCouponRulebooks", "rulebooks">;
export type Rulebook = Answer<"getCouponRulebook">["rulebook"];
type Changes = Body<"updateCouponRulebook">;
type Code = Row<"listCoupons", "coupons">;
type SavedView = Row<"listSavedViews", "views">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Whether publishing would change anything, as the server compares them: rules and audience. */
export const draftDiffers = ({ hasUnpublishedChanges }: Listed | Rulebook) => hasUnpublishedChanges;

/** Which version is live, and whether the draft has moved on from it. */
export function stateOf(rulebook: Listed | Rulebook, { words }: Reading): Chip[] {
  const published = rulebook.publishedVersion;
  if (!published) return [{ label: words("rb-draft-only"), tone: "warning" }];
  return [
    { label: words("rb-version", { version: published.version }), tone: "success" },
    ...(draftDiffers(rulebook)
      ? [{ label: words("rb-draft-changed"), tone: "warning" } as Chip]
      : []),
  ];
}

const date = (value: string | null | undefined, { locale }: Reading) =>
  value ? formatDate(value, { locale }) : null;

/**
 * The operator's own saved views of the users list: an audience has to be one,
 * and the publisher has to own it too.
 */
export const audienceViews: ChoiceSource = {
  operation: listSavedViews,
  query: () => ({ filters: { resource: "users" } }),
  choice: (view: SavedView) =>
    view.resource === "users" && view.mine ? { value: view.id, label: view.name } : null,
};

/** Every saved view of the users list the operator can read, to name an audience by. */
export const viewNames: ChoiceSource = {
  operation: listSavedViews,
  query: () => ({ filters: { resource: "users" } }),
  choice: (view: SavedView) => ({ value: view.id, label: view.name }),
};

/** Read with a promotion's page and never with the list: the rules are said with the builder's words. */
export function lazily<P extends object>(load: () => Promise<React.ComponentType<P>>) {
  const Lazy = React.lazy(() => load().then((Component) => ({ default: Component })));
  return function Lazily(props: P) {
    return React.createElement(
      React.Suspense,
      { fallback: null },
      React.createElement(Lazy as React.ComponentType<P>, props),
    );
  };
}
const DraftRules = lazily(() => import("./RulesSummary").then((one) => one.DraftRules));
const PublishedRules = lazily(() => import("./RulesSummary").then((one) => one.PublishedRules));
const DraftAudience = lazily(() => import("./DraftAudience").then((one) => one.DraftAudience));

const thisRulebook = {
  operation: getCouponRulebook,
  pick: (answer: Answer<"getCouponRulebook">) => answer.rulebook,
};

export const rulebooks: ListBinding<Listed> = {
  kind: "list",
  operation: listCouponRulebooks,
  rowId: (rulebook) => rulebook.id,
  rowName: (rulebook) => rulebook.name,
  rowParams: ({ id }) => ({ id }),
  filters: { created: { key: "created", range: true } },
  columns: {
    name: { value: (rulebook) => rulebook.name, sort: "name" },
    state: { value: stateOf },
    rules: { value: (rulebook) => rulebook.draftRules.length },
    aud: {
      // The draft's: a view the operator cannot read is left blank, never shown as an id.
      value: (rulebook) => rulebook.audienceViewId,
      names: viewNames,
    },
    pub: { value: (rulebook) => rulebook.publishedVersion?.publishedAt },
    upd: { value: (rulebook) => rulebook.updatedAt, sort: "updatedAt" },
  },
};

/** Every code behind the promotion, newest first. */
const codes: TableBlockBinding<Code> = {
  kind: "table",
  operation: listCoupons,
  query: ({ id }) => ({ filters: { rulebookId: id ?? "" } }),
  rowId: ({ id }) => id,
  rowName: ({ code }) => code,
  rowParams: ({ id }) => ({ id }),
  empty: "rb-no-codes",
  columns: {
    c: { value: ({ code }) => code },
    s: {
      value: ({ isActive }, { words }) =>
        isActive
          ? { label: words("on"), tone: "success" }
          : { label: words("off"), tone: "neutral" },
    },
    u: { value: ({ timesUsed }) => timesUsed },
  },
};

export const rulebook: RecordBinding<Rulebook> = {
  kind: "record",
  source: thisRulebook,
  title: (rulebook) => rulebook.name,
  subtitle: (rulebook, reading) =>
    reading.words("rb-subtitle", { created: date(rulebook.createdAt, reading) ?? "" }),
  chips: stateOf,
  blocks: {
    "draft.draft-rules": { kind: "custom", Component: DraftRules },
    "draft.audience": { kind: "custom", Component: DraftAudience },
    callout: {
      kind: "callout",
      when: (rulebook: Rulebook) => rulebook.publishedVersion !== null && draftDiffers(rulebook),
    },
    "codes.this-promotion-s-codes": codes,
    "published-version.version-3": {
      kind: "fields",
      rows: {
        "published-by": {
          value: (rulebook: Rulebook) => rulebook.publishedVersion?.publishedBy?.displayName,
        },
        published: {
          value: (rulebook: Rulebook, reading: Reading) =>
            rulebook.publishedVersion
              ? reading.words("rb-published-as", {
                  version: rulebook.publishedVersion.version,
                  at: date(rulebook.publishedVersion.publishedAt, reading) ?? "",
                })
              : reading.words("rb-not-published"),
        },
        audience: {
          value: (rulebook: Rulebook, { words }: Reading) =>
            rulebook.publishedVersion?.audience?.name ??
            (rulebook.publishedVersion ? words("rb-no-audience") : null),
        },
      },
    },
    "published-version.rules-of-this-version-immutable": {
      kind: "custom",
      Component: PublishedRules,
    },
  },
};

export const rulebookEdit: FormBinding<Rulebook> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 200 } },
    aud: { name: "audienceViewId", choices: audienceViews },
    rules: { name: "draftRules", control: COUPON_RULES, config: () => ({ draft: true }) },
  },
  edit: {
    source: thisRulebook,
    operation: updateCouponRulebook,
    name: (rulebook) => rulebook.name,
    initial: (rulebook) => ({
      name: rulebook.name,
      audienceViewId: rulebook.audienceViewId ?? "",
      draftRules: readRules(rulebook.draftRules),
    }),
    request: (values, params, rulebook) => {
      const model = modelOf(values.draftRules);
      return {
        params: { id: params.id ?? rulebook.id },
        body: {
          ...(text(values.name) && text(values.name) !== rulebook.name
            ? { name: text(values.name) }
            : {}),
          // Always sent, so the body is never empty: an audience left out is none.
          audienceViewId: text(values.audienceViewId) || null,
          // Untouched rules are not sent: the last save replaces the whole list.
          ...(model.dirty ? { draftRules: writeRules(model) } : {}),
        } satisfies Changes,
      };
    },
  },
};

export const newRulebook: FormDialogBinding<unknown> = {
  kind: "form",
  fields: { name: { name: "name", rules: { maxLength: 200 } } },
  request: (values) => ({
    body: { name: text(values.name) } satisfies Body<"createCouponRulebook">,
  }),
  // Its rules are written next.
  after: (answer: Answer<"createCouponRulebook">, tools) =>
    tools.go("rulebookEdit", { id: answer.rulebook.id }),
};

export const rename: FormDialogBinding<Rulebook> = {
  kind: "form",
  fields: { name: { name: "name", rules: { maxLength: 200 } } },
  initial: (rulebook) => ({ name: rulebook.name }),
  request: (values, page, rulebook) => ({
    params: { id: page.id ?? rulebook.id },
    body: { name: text(values.name) } satisfies Changes,
  }),
};
