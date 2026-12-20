import type { CatalogMeta } from "../types";

export const stepUpDialogEntry: CatalogMeta = {
  name: "StepUpDialog",
  importPath: "@/components/ui/step-up",
  sourcePath: "src/components/ui/step-up.tsx",
  kind: "primitive",
  summary:
    "Asks the operator to prove it is still them before a sensitive action runs, over the form that asked, then runs the same action again with the same input. A mutation opts in with `stepUp: true`, and the shell's `StepUpProvider` draws it with the adapter a fork sets in `src/config/backend.ts`.",
  whenNotToUse:
    "Not ConfirmDialog, which asks whether you are sure: this asks who you are, and a wrong answer is a retry rather than a cancel. Not the session ending, which is SessionEndedDialog and signs in again. Never drawn by a screen for itself: a screen declares `stepUp` on its mutation, and where the fork has no step-up endpoint the declaration does nothing.",
  keywords: [
    "step up",
    "re-authenticate",
    "confirm identity",
    "sudo mode",
    "two factor",
    "one time code",
    "reauthenticate",
    "verify",
    "identity",
    "password",
    "sensitive",
  ],
  skills: ["security-review", "data-layer", "ux", "a11y-rtl"],
  related: ["Modal", "ConfirmDialog", "PasswordInput", "SecretReveal"],
  variants: {
    factor: ["password", "code"],
    reason: ["required", "expired"],
  },
  states: ["default", "invalid", "error"],
  overlay: {
    open: "click",
    states: ["invalid", "error"],
  },
  props: [
    {
      name: "open",
      type: "boolean",
      description: "Whether it is asking. `StepUpProvider` sets it; a screen never does.",
    },
    {
      name: "reason",
      type: '"required" | "expired"',
      description:
        "Why it is asking: the first time, or because the grant lapsed before the action ran. It asks at most twice for one action.",
    },
    {
      name: "factor",
      type: '"password" | "code"',
      description:
        "What the operator proves: their password, or an authenticator or recovery code. The fork's adapter says which.",
    },
    {
      name: "exchange",
      type: "(proof, signal) => Promise<StepUpOutcome>",
      description:
        "Trades the factor for a grant. A refusal carries the server's message, the attempts it says are left and any wait, which the confirm button counts down.",
    },
    {
      name: "onDone",
      type: "(granted: boolean) => void",
      description: "`true` once a grant is held, `false` when the operator cancels.",
    },
  ],
  example: `// src/config/backend.ts — the shell mounts it; a fork only supplies the adapter:
export const stepUp: StepUpAdapter = { factor: "password", required, exchange };

// On the action that needs it:
const remove = useApiMutation({ resource: "records", stepUp: true }, deleteRecord);`,
};
