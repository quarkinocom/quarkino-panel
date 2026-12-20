/**
 * The identifiers as validation rules, in `validators.ts`' shape.
 *
 * Each returns `{ key }` for `forms.errors`, never a sentence, and `null` for
 * an empty value: whether a value is required is `validate.ts`' question. A
 * control registered for one of these (`registerField`, or a fork's own
 * control) passes the rule as its `validate`.
 */
import type { FieldIssue } from "../../forms/types.ts";
import { isCardNumber, isIranMobile, isNationalId, isPostalCode, isSheba } from "./identifiers.ts";

const rule =
  (check: (value: string) => boolean, key: string) =>
  (value: string): FieldIssue | null =>
    !value.trim() || check(value) ? null : { key };

export const validateNationalId = rule(isNationalId, "invalid-national-id");
export const validateSheba = rule(isSheba, "invalid-sheba");
export const validateCardNumber = rule(isCardNumber, "invalid-card-number");
export const validateIranMobile = rule(isIranMobile, "invalid-mobile");
export const validatePostalCode = rule(isPostalCode, "invalid-postal-code");
