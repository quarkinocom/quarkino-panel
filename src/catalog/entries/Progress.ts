import type { CatalogMeta } from "../types";

export const progressEntry: CatalogMeta = {
  name: "Progress",
  importPath: "@/components/ui/progress",
  sourcePath: "src/components/ui/progress.tsx",
  kind: "primitive",
  summary: "A task in flight, and the part of it that is done.",
  whenNotToUse:
    "Only where the fraction is genuinely known. A wait whose length is unknowable is a Spinner in the control that started it, or RouteProgress for a navigation — a determinate bar carrying an invented number is worse than no bar. A region loading for the first time is a Skeleton; a value re-fetching in place is an InlineRefresh, which keeps the stale value on screen. A level inside a range — storage against a quota, a score against a target — is Gauge, and the difference is the ARIA role rather than the drawing: a meter is a level that can go either way and never finishes, a progressbar is a task that ends. A record moving through server-driven stages is StatusSteps, and a form split across pages that the user drives is navigation, not progress.",
  keywords: [
    "progress bar",
    "percent complete",
    "how far along",
    "upload progress",
    "import running",
    "determinate loading",
    "step 3 of 5",
    "completion",
    "loading",
    "percent",
  ],
  skills: ["loading-and-feedback", "component-standards", "a11y-rtl", "design-system"],
  related: ["Gauge", "Spinner", "Skeleton", "InlineRefresh", "StatusSteps", "StatusChip"],
  variants: {
    tone: ["neutral", "info", "progress", "success", "warning", "danger"],
    size: ["sm", "md"],
    readout: ["percent", "ratio", "none"],
    layout: ["stacked", "inline"],
  },
  states: ["default", "loading", "zero", "empty", "error", "partial", "long"],
  props: [
    {
      name: "layout",
      type: '"stacked" | "inline"',
      default: '"stacked"',
      description:
        "Where the label and the figure sit. `stacked` is a caption over the rail, which is right where the bar is the subject of its region. `inline` puts label, rail and figure on one line, for a table cell: stacked with the label hidden is still a caption line, a gap and the rail — 30–34px against DataTable's 40px row, so it grows every row on the list by about 14.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "Already translated, and required with no default: it is the progressbar's accessible name whether or not it is drawn. A default here would ship an unnamed control that passes every check which only counts attributes.",
    },
    {
      name: "value",
      type: "number",
      description:
        "How far along. Omit it to say the fraction is not knowable — the bar then sweeps and carries no aria-valuenow, which is how ARIA spells indeterminate. Do not pass an invented number to avoid the sweep.",
    },
    {
      name: "max",
      type: "number",
      default: "100",
      description:
        "The finish line. A max of zero is a third thing rather than a small one: there is nothing to do at all, so the readout is omitted instead of printing 0% — “0 of 0 files” is not “0% of the files”.",
    },
    {
      name: "tone",
      type: '"neutral" | "info" | "progress" | "success" | "warning" | "danger"',
      default: '"progress"',
      description:
        "StatusChip's six, imported rather than redeclared, so a row carrying both a chip and a bar cannot say two different things. Meaning, never position: five bars in a list share one tone unless one of them means something.",
    },
    {
      name: "readout",
      type: '"percent" | "ratio" | "none"',
      default: '"percent"',
      description:
        "ratio prints “3 of 5”, for a task counted in whole things — steps, files, records — where the two numbers say more than the division does. The percentage leaves both ends exact: only a finished task prints 100%, and anything that has started prints at least 1%. none is the one to think about: measured on the page, a mid-luminance fill against any lighter track tops out at 2.3–3.0:1 in the light theme and no track colour can lift it, so the figure is how the value survives a bar whose edge somebody cannot make out. A screen reader gets the reading either way, through aria-valuetext.",
    },
    {
      name: "description",
      type: "string",
      description:
        "A second line under the bar, already translated — what is happening, or why it stopped. It is associated with aria-describedby, so it is read with the bar rather than found separately.",
    },
    {
      name: "delayed",
      type: "boolean",
      default: "true",
      description:
        "The 200 ms threshold from loading-and-feedback, on by default because this is an indicator of a wait. Turn it off where the bar is furniture rather than a wait — a step counter, a quota, a completion score — which are not waiting for anything and belong on screen from the first frame. The box holds its space either way, so nothing shifts when the bar arrives.",
    },
    {
      name: "labelHidden",
      type: "boolean",
      default: "false",
      description: "Keeps the label for a screen reader and takes it off the screen.",
    },
  ],
  example: `<Progress
  label={t("importing")}
  value={done}
  max={total}
  readout="ratio"
  description={t("sending-records")}
/>`,
};
