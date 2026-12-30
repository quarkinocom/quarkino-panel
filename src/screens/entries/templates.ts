import { listLayoutTemplates } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { FieldBindings } from "@/lib/pages/binding";

import type { Entry } from "./entries";

/** Which template, and what becomes of the layout there is. `counted` learns each one's rows. */
export const templateFields = (entry: Entry, counted: Map<string, number>): FieldBindings => ({
  tpl: {
    name: "templateId",
    errors: ["layout.template_not_applicable", "layout.template_not_found"],
    choices: {
      operation: listLayoutTemplates,
      choice: ({ id, name, contentTypeId, rows }: Row<"listLayoutTemplates", "templates">) => {
        if (contentTypeId && contentTypeId !== entry.contentTypeId) return null;
        counted.set(id, rows.length);
        return { value: id, label: name };
      },
    },
  },
  mode: {
    name: "mode",
    values: { "add-below-the-current-layout": "append", "replace-it": "replace" },
  },
});
