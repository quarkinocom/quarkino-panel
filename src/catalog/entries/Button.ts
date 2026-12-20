import type { CatalogMeta } from "../types";

export const buttonEntry: CatalogMeta = {
  name: "Button",
  importPath: "@/components/ui/button",
  sourcePath: "src/components/ui/button.tsx",
  kind: "primitive",
  summary: "The control that performs an action.",
  whenNotToUse:
    "Navigating somewhere is a link, not a button — a Link looks the same and gets middle-click, open-in-new-tab and a URL for free.",
  keywords: ["action", "submit", "cta", "press", "click", "pending", "confirmation", "copied"],
  skills: ["component-standards", "loading-and-feedback", "a11y-rtl"],
  related: ["Toggle", "DropdownMenu", "Toast", "CopyButton", "HoldToConfirmButton"],
  variants: { variant: ["primary", "outline", "ghost", "danger"], size: ["sm", "md", "icon"] },
  // `active` is the press: two percent smaller while held, and not at
  // all under reduced motion. A still cannot hold a button down, so it is a
  // state to try rather than one to look at.
  states: ["default", "hover", "focus-visible", "active", "disabled", "loading", "confirmed"],
  props: [
    {
      name: "type",
      type: '"button" | "submit" | "reset"',
      default: '"button"',
      description:
        "Defaults to button, not to the platform's submit: a button with no type inside a form submits it, which is how an Add files control once submitted the form it was in. A submit says so with type=\"submit\". Not applied under asChild, where the child is the caller's element.",
    },
    {
      name: "variant",
      type: '"primary" | "outline" | "ghost" | "danger"',
      default: '"primary"',
      description: "Visual weight. Danger is for destructive actions only.",
    },
    {
      name: "size",
      type: '"sm" | "md" | "icon"',
      default: '"md"',
      description:
        "Padding and text size. icon is the square: a 36px box with no padding, for a button whose whole content is a glyph — a worded size's padding cannot make one, which is why five places here drew their own before it existed. Every size grows to a 44px minimum on a coarse pointer, in both axes.",
    },
    {
      name: "loading",
      type: "boolean",
      description: "Disables the control and overlays a spinner. The width does not change.",
    },
    {
      name: "confirmed",
      type: "boolean",
      description:
        'The action succeeded and its whole result is this control. Overlays a tick and the confirmation, held for a readable minimum. Does not disable — that would drop a keyboard user\'s focus. Requires confirmedLabel. Under size="icon" the tick stands alone and the label is announced rather than drawn: there is no room for a word, and the live region carries it either way.',
    },
    {
      name: "confirmedLabel",
      type: "ReactNode",
      description:
        "What it says while confirmed. Announced through a live region, not only drawn. Required whenever confirmed is passed.",
    },
    { name: "startIcon", type: "ReactNode", description: "Icon before the label." },
    {
      name: "asChild",
      type: "boolean",
      description:
        "Render the caller's own element — an <a>, a Link — carrying this button's classes, and nothing else: the element is the whole content, so the icon and the label go inside it. Refuses loading, confirmed, startIcon and endIcon at the type, because each of those needs a wrapper this cannot draw, and a link is not an action in flight and has no result to confirm. There is no cell for it here for that same reason — an as: [button, link] axis would have a loading cell and a confirmed cell that cannot demonstrate what they are named for — so the branch is held by tests/components/button.test.tsx instead.",
    },
  ],
  example: `<Button variant="primary" loading={saving} onClick={save}>\n  Save\n</Button>`,
};
