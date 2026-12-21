/**
 * Every row of actions under a dialog or a sheet. On a phone the actions share
 * the width equally and are tall enough for a thumb, and the row clears the
 * home indicator; from `md` up they gather on the trailing edge.
 */
export const DIALOG_ACTIONS_CLASS = [
  "gap-3 max-md:grid max-md:auto-cols-fr max-md:grid-flow-col",
  "max-md:*:min-h-12 max-md:*:min-w-0",
].join(" ");

/** The close button in the corner of a dialog's or a sheet's header. */
export const DIALOG_CLOSE_CLASS = [
  "bg-surface-raised text-foreground-muted hover:text-foreground rounded-panel",
  "flex size-10 shrink-0 items-center justify-center transition-colors pointer-coarse:size-11",
  "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
].join(" ");
