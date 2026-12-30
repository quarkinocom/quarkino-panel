import { getCampaign } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import {
  formatDateRange,
  formatDate,
  formatMoney,
  formatPercent,
  majorToMinorUnits,
  minorToMajorUnits,
} from "@/lib/format";
import type { FieldChoice, PageParams, Reading, RecordSource, Chip } from "@/lib/pages/binding";
import type { FormValues } from "@/lib/forms/types";

export type Campaign = Answer<"getCampaign">["campaign"];
type Kind = Campaign["discountKind"];
type Scope = Campaign["scope"];

export const KINDS: readonly Kind[] = ["PERCENT", "FIXED", "PRICE_OVERRIDE"];
export const SCOPES: readonly Scope[] = ["ALL", "CONTENT_TYPE", "TERM", "ENTRY", "PRICE_LIST"];

const KIND_WORD: Record<Kind, string> = {
  PERCENT: "kind-percent",
  FIXED: "kind-fixed",
  PRICE_OVERRIDE: "kind-override",
};

export const kindOptions = ({ words }: Reading): FieldChoice[] =>
  KINDS.map((value) => ({ value, label: words(KIND_WORD[value]) }));

const scopeWord = (scope: Scope, { words }: Reading) => words(scope.toLowerCase());

export const scopeOptions = (reading: Reading): FieldChoice[] =>
  SCOPES.map((value) => ({ value, label: scopeWord(value, reading) }));

/** A percent is kept in hundredths of a percent. */
const PERCENT_DIGITS = 2;

/** The discount as a person reads it. */
export function discountText(campaign: Campaign, { words, locale }: Reading): string {
  if (campaign.discountKind === "PERCENT") {
    return words("percent-off", {
      percent: formatPercent(campaign.value / 10 ** (PERCENT_DIGITS + 2), {
        locale,
        fractionDigits: campaign.value % 100 === 0 ? 0 : 2,
      }),
    });
  }
  const amount = formatMoney(campaign.value, campaign.currencyCode, locale, { minor: true });
  return words(campaign.discountKind === "FIXED" ? "amount-off" : "price-override", { amount });
}

export function scopeText(campaign: Campaign, reading: Reading): string {
  const scope = scopeWord(campaign.scope, reading);
  const count = campaign.targets?.length ?? 0;
  const [only] = campaign.targetNames;
  if (count === 1 && only?.name) return reading.words("one-target", { scope, name: only.name });
  return count > 0 ? reading.words("scope-with-targets", { scope, count }) : scope;
}

/** When it runs: an end is not part of it. */
export function windowText(campaign: Campaign, { words, locale }: Reading): string {
  const { startsAt, endsAt } = campaign;
  if (startsAt && endsAt) return formatDateRange(startsAt, endsAt, { locale });
  if (startsAt) return words("from-date", { date: formatDate(startsAt, { locale }) });
  if (endsAt) return words("until-date", { date: formatDate(endsAt, { locale }) });
  return words("always");
}

/** Switched off, not yet started, running, or over. */
export function statusChip(campaign: Campaign, { words }: Reading, now = Date.now()): Chip {
  if (!campaign.isActive) return { label: words("off"), tone: "neutral" };
  if (campaign.active) return { label: words("running"), tone: "success" };
  if (campaign.startsAt && Date.parse(campaign.startsAt) > now)
    return { label: words("scheduled"), tone: "info" };
  return { label: words("ended"), tone: "neutral" };
}

/** `isActive` is the switch. Unsaid is on, as the contract does not say otherwise. */
export const isOn = (campaign: Pick<Campaign, "isActive">) => campaign.isActive;

/**
 * One campaign, read by its id: a link opens it however far down the list it
 * is, and one that is gone is not found.
 */
export const campaignAt = (
  id: (page: PageParams) => string | undefined,
): RecordSource<Campaign> => ({
  operation: getCampaign,
  params: (page) => ({ ...page, id: id(page) ?? "" }),
  pick: (answer: Answer<"getCampaign">) => answer.campaign,
});

/** The form's field for each scope's targets. */
const TARGETS_OF: Partial<Record<Scope, string>> = {
  CONTENT_TYPE: "targetTypes",
  TERM: "targets",
  ENTRY: "targetEntries",
  PRICE_LIST: "targetLists",
};

/** The targets of the scope chosen, and none for a campaign on everything. */
const targetsOf = (values: FormValues): string[] => {
  const field = TARGETS_OF[(text(values.scope) || "ALL") as Scope];
  const held = field ? values[field] : undefined;
  return Array.isArray(held) ? held.map(String) : [];
};

/** What the form shows for a campaign: a percent as a percent, an amount as an amount. */
export function formValues(campaign: Campaign): FormValues {
  const amount =
    campaign.discountKind === "PERCENT"
      ? campaign.value / 10 ** PERCENT_DIGITS
      : campaign.currencyCode
        ? minorToMajorUnits(campaign.value, campaign.currencyCode)
        : campaign.value;
  return {
    name: campaign.name,
    key: campaign.key,
    badgeLabel: campaign.badgeLabel ?? "",
    discountKind: campaign.discountKind,
    value: amount,
    currencyCode: campaign.currencyCode ?? "",
    scope: campaign.scope,
    // The targets stand in the field of their scope's kind.
    [TARGETS_OF[campaign.scope] ?? "targets"]: campaign.targets ?? [],
    startsAt: campaign.startsAt ?? null,
    endsAt: campaign.endsAt ?? null,
    priority: campaign.priority ?? 0,
    stackable: Boolean(campaign.stackable),
    isActive: campaign.isActive,
  };
}

/** What the saved targets are called: the server names them, and leaves out the name of one that is gone. */
export const savedTargets = (
  campaign: Pick<Campaign, "targetNames"> | undefined,
  { words }: Reading,
): FieldChoice[] =>
  (campaign?.targetNames ?? []).map(({ id, name }) => ({
    value: id,
    label: name ?? words("nameless", { id }),
  }));

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The request a form makes, in the contract's own units. */
export function changes(values: FormValues) {
  const kind = (text(values.discountKind) || "PERCENT") as Kind;
  const currency = kind === "PERCENT" ? "" : text(values.currencyCode).toUpperCase();
  const typed = Number(values.value) || 0;
  return {
    name: text(values.name),
    badgeLabel: text(values.badgeLabel) || null,
    discountKind: kind,
    // A percent is the shop's to cap; the server refuses one that is too high.
    value:
      kind === "PERCENT"
        ? majorToMinorUnits(typed, "", PERCENT_DIGITS)
        : majorToMinorUnits(typed, currency || "", currency ? undefined : 0),
    // A currency sent with a percent is not checked, so none is sent.
    currencyCode: currency || null,
    scope: (text(values.scope) || "ALL") as Scope,
    targets: targetsOf(values),
    startsAt: text(values.startsAt) || null,
    endsAt: text(values.endsAt) || null,
    priority: Number(values.priority) || 0,
    stackable: Boolean(values.stackable),
    isActive: values.isActive === undefined ? true : Boolean(values.isActive),
  };
}
