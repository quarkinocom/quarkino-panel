import { listNewsletterSubscribers } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type {
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
} from "@/lib/pages/binding";

import { fixedTabs } from "../saved-views";
import { NewsletterRowDialog } from "./NewsletterRowDialog";
import {
  accountName,
  consentChip,
  consentOptions,
  mayLeave,
  proofAt,
  sourceChip,
  sourceOptions,
  type Subscriber,
} from "./consent";

const list: ListBinding<Subscriber> = {
  kind: "list",
  operation: listNewsletterSubscribers,
  savedViews: fixedTabs("newsletter", listNewsletterSubscribers, {
    subscribed: { consentStatus: "SUBSCRIBED" },
    pending: { consentStatus: "PENDING" },
    unsubscribed: { consentStatus: "UNSUBSCRIBED" },
  }),
  rowId: ({ id }) => id ?? "",
  rowName: ({ email }) => email ?? "",
  counts: [
    { words: "count-total" },
    { words: "count-subscribed", filters: { consentStatus: "SUBSCRIBED" } },
  ],
  columns: {
    email: { value: ({ email }) => email, sort: "email" },
    status: { value: ({ consentStatus }, reading) => consentChip(consentStatus, reading) },
    source: { value: ({ source }, reading) => sourceChip(source, reading) },
    account: { value: (subscriber, reading) => accountName(subscriber, reading) },
    joined: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
    proof: { value: proofAt },
  },
  filters: {
    consent: { key: "consentStatus", options: (reading) => consentOptions(reading) },
    source: { key: "source", options: (reading) => sourceOptions(reading) },
    joined: { key: "created", range: true },
  },
};

/** What the list shows now, under the words the export is asked with. */
const exportList: ConfirmDialogBinding<undefined> = {
  kind: "confirm",
  request: (_none, _page, asked) => {
    const { consentStatus, source } = asked?.filters ?? {};
    const [by] = asked?.sort ?? [];
    return {
      query: {
        ...(asked?.search ? { q: asked.search } : {}),
        ...(consentStatus ? { consentStatus: String(consentStatus) } : {}),
        ...(source ? { source: String(source) } : {}),
        // The file holds the rows the list shows, so it is asked with the same dates.
        ...(asked?.range?.from ? { createdFrom: asked.range.from } : {}),
        ...(asked?.range?.to ? { createdTo: asked.range.to } : {}),
        ...(by ? { sort: `${by.dir === "desc" ? "-" : ""}${by.field}` } : {}),
      },
    };
  },
};

/** For whoever asked in another way: it cannot be undone here, and the reason is kept. */
const remove: FormDialogBinding<Subscriber> = {
  kind: "form",
  fields: { reason: { name: "reason", rules: { minLength: 3, maxLength: 500 } } },
  request: ({ reason }, _page, { id }) => ({
    params: { id: id ?? "" },
    body: {
      reason: String(reason ?? "").trim(),
    } satisfies Body<"unsubscribeNewsletterSubscriber">,
  }),
};

export const binding: PageBinding = {
  views: { list },
  recordName: ({ email }: Subscriber) => email ?? "",
  actions: {
    "unsubscribe-on-request": { when: mayLeave },
    "open-the-person": {
      // An address nobody signed up with, or an erased account, has no page.
      href: (subscriber: Subscriber, _page, { person }) =>
        subscriber.user && !subscriber.user.deleted ? person(subscriber.user.id) : null,
    },
  },
  dialogs: {
    export: exportList,
    remove,
    row: { kind: "custom", Component: NewsletterRowDialog },
  },
};
