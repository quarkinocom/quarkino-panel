import { getEntryTerms, listTerms } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { FieldBindings, RecordSource } from "@/lib/pages/binding";

type Terms = Answer<"getEntryTerms">;
type Term = Terms["terms"][number];

export const termsOf = (id: string): RecordSource<Terms> => ({
  operation: getEntryTerms,
  params: () => ({ id }),
});

/** Two vocabularies may each have a term of one name. */
const choice = ({ id, displayName, taxonomy }: Term) => ({
  value: id,
  label: `${displayName} · ${taxonomy.name}`,
});

export const termFields: FieldBindings = {
  topics: {
    name: "termIds",
    // None at all is a set too.
    required: false,
    choices: {
      operation: listTerms,
      choice,
      search: {
        first: { operation: listTerms },
        chosen: ({ terms }: Terms) => terms.map(choice),
      },
    },
  },
};
