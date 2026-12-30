import type { FieldBindings } from "@/lib/pages/binding";

export const NUMBER: FieldBindings = {
  cur: { name: "current" },
  new: {
    name: "phone",
    autocomplete: "tel",
    errors: ["account.phone_invalid", "account.phone_verification_unavailable"],
  },
};

export const CODE: FieldBindings = {
  code: { name: "code", autocomplete: "one-time-code", errors: ["account.phone_code_invalid"] },
};

export const DEVICE: FieldBindings = {
  label: { name: "label", required: false, rules: { maxLength: 120 } },
};
