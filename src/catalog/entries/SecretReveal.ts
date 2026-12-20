import type { CatalogMeta } from "../types";

export const secretRevealEntry: CatalogMeta = {
  name: "SecretReveal",
  importPath: "@/components/ui/secret-reveal",
  sourcePath: "src/components/ui/secret-reveal.tsx",
  kind: "primitive",
  summary:
    "A stored secret the server shows on request. Revealing is a request, with its own loading, refusal and failure, and hiding drops the value.",
  whenNotToUse:
    "Not PasswordInput, whose eye shows what the operator typed, a value already in the browser. Here the value is not in the browser until the server is asked, and asking is usually permission-gated and audited. Not MaskedInput, a format template. Not SecretField, for a secret the server will never show; that one is replaced, not revealed. And never with the value in a URL, a `title`, an `aria-label` or a log, which is why the value is drawn as text and nowhere else.",
  keywords: [
    "secret",
    "reveal",
    "credentials",
    "masked",
    "connection string",
    "show password",
    "audit",
    "unmask",
  ],
  skills: ["security-review", "component-standards", "loading-and-feedback", "a11y-rtl"],
  related: ["SecretField", "SecretOnce", "PasswordInput", "CopyButton"],
  variants: {},
  states: ["default", "loading", "error"],
  props: [
    {
      name: "reveal",
      type: "(signal: AbortSignal) => Promise<string>",
      description:
        "Asks the server for the value, rejecting with an `AppError`. Called only when the operator asks, and cancelled if they hide it or leave first. A 403 is drawn as a refusal with no retry, and anything else as a failure with one.",
    },
    {
      name: "label",
      type: "string",
      description:
        "What the value is, such as a connection password, for the controls' accessible names. It names the secret, never carries it.",
    },
  ],
  example: `<SecretReveal\n  label="Connection password"\n  reveal={(signal) => api.request<string>({ method: "GET", path: \`/databases/\${id}/connection?reveal=true\`, signal })}\n/>`,
};
