import { listServiceClients } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { ChoiceSource } from "@/lib/pages/binding";

export type Scope = Answer<"listServiceClients">["availableScopes"][number];

/** The scopes this instance's modules declare, named by the server. They come beside the list's rows. */
export const availableScopes = (answer: Answer<"listServiceClients">): readonly Scope[] =>
  answer.availableScopes;

/**
 * What a client may be given. One it already has and whose module is off is
 * offered too: the server keeps it, and refuses to give it back once taken.
 */
export const scopeChoices = (held: readonly string[] = []): ChoiceSource => ({
  operation: listServiceClients,
  pick: (answer: Answer<"listServiceClients">) => {
    const offered = availableScopes(answer);
    return [...offered, ...held.filter((key) => !offered.some((one) => one.key === key))];
  },
  choice: (scope: Scope | string, _page, _about, { words }) =>
    typeof scope === "string"
      ? { value: scope, label: words("scope-off", { key: scope }) }
      : {
          value: scope.key,
          label: scope.label,
          description: `${scope.description} (${scope.key})`,
        },
});

/** The name of a scope, for a chip that carries its key. */
export const scopeNames: ChoiceSource = {
  operation: listServiceClients,
  pick: availableScopes,
  choice: ({ key, label }: Scope) => ({ value: key, label }),
};
