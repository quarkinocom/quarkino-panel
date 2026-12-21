import { listNewsletterSubscribers } from "@/lib/api/generated/quarkino-operations";
import type { ListBinding, PageBinding } from "@/lib/pages/binding";

import { NewsletterRowDialog } from "./NewsletterRowDialog";
import {
  accountName,
  consentChip,
  consentOptions,
  proofAt,
  sourceChip,
  sourceOptions,
  type Subscriber,
} from "./consent";

const list: ListBinding<Subscriber> = {
  kind: "list",
  operation: listNewsletterSubscribers,
  rowId: ({ id }) => id,
  rowName: ({ email }) => email,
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
  },
};

export const binding: PageBinding = {
  views: { list },
  dialogs: { row: { kind: "custom", Component: NewsletterRowDialog } },
};
