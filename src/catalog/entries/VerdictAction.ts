import type { CatalogMeta } from "../types";

export const verdictActionEntry: CatalogMeta = {
  name: "VerdictAction",
  importPath: "@/components/ui/verdict-action",
  sourcePath: "src/components/ui/verdict-action.tsx",
  kind: "primitive",
  summary:
    "A check whose answer is a verdict: passed or failed, with the server's reason and when it was checked, kept under the button until the next run replaces it.",
  whenNotToUse:
    "Not a Button with a Toast: the toast goes, and a failure the operator can no longer read is one they cannot act on. Not StatusReadout, whose reason sits inside a panel that closes. Not for an action that changes something and should refresh a list; a check only reports. A check that never got an answer is drawn as that, never as a failed verdict.",
  keywords: [
    "test connection",
    "verify",
    "health check",
    "send test",
    "verdict",
    "check",
    "test",
    "probe",
    "diagnose",
  ],
  skills: ["loading-and-feedback", "ux", "component-standards", "a11y-rtl"],
  related: ["Button", "StatusChip", "StatusReadout", "Toast", "RoutingGrid"],
  variants: {},
  states: ["default", "loading", "confirmed", "error", "long"],
  props: [
    {
      name: "label",
      type: "string",
      description:
        "What the button says, such as testing a connection or sending a test to yourself.",
    },
    {
      name: "run",
      type: "(signal: AbortSignal) => Promise<{ ok: true; detail?: string } | { ok: false; reason: string }>",
      description:
        "Runs the check. A rejection means it got no answer, which is drawn apart from a verdict of failed.",
    },
  ],
  example: `<VerdictAction
  label={t("test-connection")}
  run={(signal) => adapter.verifyChannel(id, signal)}
/>`,
};
