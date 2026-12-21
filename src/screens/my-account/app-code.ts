import type { FieldBindings } from "@/lib/pages/binding";
import type { FormGroup } from "@/lib/pages/PageForm";

/** The one field of the set-up dialog, which the design draws as a picture. */
export const APP_CODE: readonly FormGroup[] = [
  {
    id: "code",
    fields: [{ id: "code", label: "words.app-code", kind: "text", ltr: true, required: true }],
  },
];

export const APP_CODE_BINDING: FieldBindings = {
  code: { name: "code", autocomplete: "one-time-code", errors: ["security.code_invalid"] },
};
