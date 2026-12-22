import { countsPromotion, SHAPES, type Condition, type RulesModel } from "./rules";

/** What the summary is said with. Every word comes from the screen's messages. */
export interface Saying {
  /** A key under `rules.summary`. */
  say: (key: string, values?: Record<string, string | number>) => string;
  /** "A, B and C" in the reader's language. */
  list: (items: readonly string[]) => string;
  /** Smallest units of the shop's currency, in words to read. */
  money: (minor: number) => string;
  percent: (whole: number) => string;
  instant: (iso: string) => string;
  /** The names of what a condition picked, where they are known. */
  names: (condition: Condition) => string[] | null;
}

function picked(condition: Condition, saying: Saying, noun: string): string {
  const names = saying.names(condition);
  return names && names.length === condition.ids.length
    ? saying.list(names)
    : saying.say(`count.${noun}`, { count: condition.ids.length });
}

/** One condition, as a phrase of the summary. `null` for one that is not filled in yet. */
export function clauseOf(condition: Condition, saying: Saying): string | null {
  const { say } = saying;
  if (!condition.what) return null;
  const { what, pick } = condition;
  switch (what) {
    case "subtotal":
      return condition.amount === null
        ? null
        : say("subtotal", { amount: saying.money(condition.amount) });
    case "items":
      return condition.count === null ? null : say("items", { count: condition.count });
    case "dates": {
      const { startsAt, endsAt } = condition;
      if (startsAt && endsAt)
        return say("dates-between", {
          start: saying.instant(startsAt),
          end: saying.instant(endsAt),
        });
      if (startsAt) return say("dates-from", { start: saying.instant(startsAt) });
      if (endsAt) return say("dates-until", { end: saying.instant(endsAt) });
      return null;
    }
    case "products":
    case "collections":
    case "brands":
    case "groups":
    case "regions":
    case "currency":
      if (condition.ids.length === 0) return null;
      return say(`${what}-${pick}`, { names: picked(condition, saying, what) });
    case "uses": {
      // Counted over every code of the promotion, or over this code alone.
      const over = countsPromotion(condition) ? "-promotion" : "";
      const parts = [
        condition.maxTotal === null
          ? null
          : say(`uses-total${over}`, { count: condition.maxTotal }),
        condition.maxPerCustomer === null
          ? null
          : say(`uses-customer${over}`, { count: condition.maxPerCustomer }),
      ].filter((part): part is string => part !== null);
      return parts.length > 0 ? saying.list(parts) : null;
    }
    case "once":
    case "first-order":
    case "vip":
      return say(what);
  }
}

/** What the code takes off, in a phrase, or `null` where it takes nothing off. */
function effectOf(model: RulesModel, saying: Saying): string | null {
  const { say } = saying;
  const { discount } = model;
  const parts: string[] = [];
  if (discount.kind === "percent" && discount.percent !== null) {
    parts.push(say("percent", { percent: saying.percent(discount.percent) }));
  } else if (discount.kind === "fixed" && discount.amount !== null) {
    parts.push(say("fixed", { amount: saying.money(discount.amount) }));
  }
  if (parts.length > 0 && discount.cap !== null) {
    parts[0] = say("capped", { discount: parts[0]!, cap: saying.money(discount.cap) });
  }
  if (discount.freeShipping) parts.push(say("free-shipping"));
  if (parts.length === 0) return model.kept.length > 0 ? say("kept-effect") : null;
  return saying.list(parts);
}

/** The whole code in one sentence. */
export function summaryOf(model: RulesModel, saying: Saying): string {
  const effect = effectOf(model, saying);
  const clauses = model.conditions
    .map((condition) => clauseOf(condition, saying))
    .filter((clause): clause is string => clause !== null);
  const conditions = saying.list(clauses);
  const sentence =
    effect === null
      ? clauses.length > 0
        ? saying.say("nothing-with", { conditions })
        : saying.say("nothing")
      : clauses.length > 0
        ? saying.say("whole", { effect, conditions })
        : saying.say("everyone", { effect });
  return model.kept.length > 0
    ? saying.say("with-kept", { sentence, count: model.kept.length })
    : sentence;
}

/** Whether a condition of this kind is a list the operator picks from. */
export const isPick = (condition: Condition) =>
  condition.what !== "" && SHAPES[condition.what].value === "pick";
