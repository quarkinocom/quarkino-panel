import type { CatalogMeta } from "../types";

export const stepperEntry: CatalogMeta = {
  name: "Stepper",
  importPath: "@/components/ui/stepper",
  sourcePath: "src/components/ui/stepper.tsx",
  kind: "primitive",
  summary:
    "A wizard the operator drives: the steps, the step they are on, and the way through — the panel arriving from the side they moved towards.",
  whenNotToUse:
    "Not for a sequence the server drives. StatusSteps reports a state machine — its current is an answer and its per-step state says where the sequence stopped — and it draws no controls because there is nothing an operator does to it; this one's current changes on a press. Not Tabs, which is why it deliberately does not take role=\"tablist\": tabs are peers, every panel exists, arrow keys rove between them and the order carries no meaning, where a wizard is ordered and its steps are not peers. Not Progress, which is a fraction of one task rather than a position in a sequence, and not Breadcrumb, which is a hierarchy rather than an order. It does not own the form either: a step is invalid because the caller says so, and whether Next succeeds is the caller's decision — a Next that disabled itself would be a dead control with no explanation attached. And it ships no Reset, because throwing away everything an operator typed is an action that needs a confirmation the base cannot write.",
  keywords: [
    "wizard",
    "multi-step form",
    "a form split across pages",
    "step 2 of 4",
    "onboarding flow",
    "next and back through a sequence",
    "guided setup",
    "checkout-style flow",
    "steps",
    "onboarding",
  ],
  skills: ["component-standards", "a11y-rtl", "design-system", "ux", "responsive", "i18n"],
  related: ["StatusSteps", "Tabs", "Progress", "SchemaForm", "Breadcrumb"],
  variants: {
    treatment: ["rail", "inline", "bar", "vertical"],
    reach: ["visited", "any", "none"],
  },
  states: ["default", "hover", "focus-visible", "active", "disabled", "invalid", "minimal", "long"],
  props: [
    {
      name: "steps",
      type: "StepperStep[]",
      required: true,
      description:
        "The sequence, in order. Each carries an id, a label already translated, an optional description, an optional icon element, and invalid when the caller has something for the operator to fix in it.",
    },
    {
      name: "current",
      type: "string",
      required: true,
      description:
        "The id of the step being shown. An id matching no step falls back to the first and says so in the console in development — reported rather than thrown, unlike StatusSteps, because this one's current belongs to a caller whose own state can legitimately be mid-change.",
    },
    {
      name: "onCurrentChange",
      type: "(id: string) => void",
      required: true,
      description:
        "Called with the id of the step the operator asked for. The component does not hold the position, the same line DataTable and Pagination draw, so one component runs against a real flow and a catalogue cell without knowing the difference.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "Names the sequence. Required, because an unlabelled list of four words announces as a list of four words.",
    },
    {
      name: "treatment",
      type: '"rail" | "inline" | "bar" | "vertical"',
      default: '"rail"',
      description:
        "rail puts the markers in a row on a connector with the label beneath, and turns vertical by itself when the stepper's own box is narrower than 560px (a container query, so a side sheet gets the column on a wide screen). inline puts the marker beside its label with a chevron between steps, and becomes a column below sm. bar is one segmented track with the labels beneath and no markers, for more steps than a row of markers holds. vertical turns the rail down the block axis, which is what a wizard in a narrow column needs and what every source block breaks at.",
    },
    {
      name: "reach",
      type: '"visited" | "any" | "none"',
      default: '"visited"',
      description:
        "How far forward a marker may be pressed. visited allows anywhere you have been plus exactly one step forward — which is what Next does, so the marker and the button cannot disagree about the same move. any makes every step pressable, for a flow being reviewed rather than filled in. none renders the markers as text and leaves Back and Next as the only way through.",
    },
    {
      name: "furthest",
      type: "string",
      description:
        "The id of the furthest step reached, where the caller keeps that itself — a wizard resumed from a saved draft knows how far the operator got last time and this component cannot. Left off, it is tracked here as a high-water mark that only grows, so stepping back to review does not un-complete the steps behind you.",
    },
    {
      name: "busy",
      type: "boolean",
      default: "false",
      description:
        "Something is in flight. Every control disables and the panel takes aria-busy, so a second press cannot ask for a third step while the second is still arriving.",
    },
    {
      name: "actions",
      type: "React.ReactNode",
      description:
        "Controls for the inline-end of the footer, beside Next. Where the last step's real action goes — Publish, Create, Invite. The base ships none of them, and no Reset.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      required: true,
      description:
        "The current step's content. It sits in a focusable group named by the step it is showing, and Back and Next move focus into it — which is the wizard pattern and also why pressing Next on the second-to-last step cannot strand focus on the button it just disabled.",
    },
  ],
  example: `<Stepper
  label={t("setup")}
  steps={steps}
  current={step}
  onCurrentChange={setStep}
  actions={<Button onClick={submit}>{t("publish")}</Button>}
>
  {panels[step]}
</Stepper>`,
};
