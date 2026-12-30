/**
 * The shape of a page, as data.
 *
 * `scripts/convert-screen.mjs` writes one of these per screen from the design's
 * spec, and `PageFromSpec` draws it. It holds what a page *is made of* — its
 * columns, fields, actions and the operation behind each — and nothing about a
 * record: which response field a column reads is the screen's binding
 * (`binding.ts`), so a converted config can be written again without losing the
 * work somebody did by hand.
 *
 * Every text here is a message key under the screen's own namespace.
 */
import type { Operation } from "../api/operations.ts";
import type { PageIconName } from "./icons.tsx";

/** A key under `screens.<id>`. */
export type TextKey = string;

export type ColumnKind =
  | "text"
  | "title"
  | "person"
  | "thumb"
  | "code"
  | "chip"
  | "chips"
  | "num"
  | "money"
  | "date"
  | "bool"
  | "toggle";

export type FieldKind =
  | "text"
  | "email"
  | "password"
  | "number"
  | "textarea"
  | "select"
  | "multiselect"
  | "radio"
  | "checks"
  | "toggle"
  | "date"
  | "datetime"
  | "readonly"
  | "tags"
  | "range"
  | "keyvalue"
  | "slug"
  | "translations"
  | "color"
  | "richtext"
  | "code"
  | "money"
  | "repeater";

export type BlockTone = "info" | "success" | "warning" | "danger";

export interface PageAction {
  id: string;
  label: TextKey;
  icon?: PageIconName;
  tone?: "danger";
  primary?: true;
  /** What it calls, and so who is offered it. */
  operation?: Operation;
  /** `view:<id>` or `dialog:<id>`. */
  to?: string;
  /** Said once it has worked. */
  toast?: TextKey;
}

export interface PageColumn {
  id: string;
  label: TextKey;
  kind: ColumnKind;
}

/** Which column goes where on a phone's card, by its id. */
export interface PageCard {
  title?: string;
  sub?: string;
  chips?: readonly string[];
  meta?: readonly string[];
  end?: string;
}

export interface PageOption {
  id: string;
  label: TextKey;
  description?: TextKey;
}

export interface PageField {
  id: string;
  label: TextKey;
  kind: FieldKind;
  required?: true;
  /** Latin input, whatever the page's direction. */
  ltr?: true;
  /** Beside the next field that is also half. */
  width?: "half";
  /** What stands before an address, in the address itself. */
  prefix?: string;
  help?: TextKey;
  placeholder?: TextKey;
  options?: readonly PageOption[];
  /** For a `repeater`: what each row holds. */
  columns?: readonly { id: string; label: TextKey }[];
  /** For a `repeater`: the words of the button that adds a row. */
  add?: TextKey;
}

export interface PageFact {
  id: string;
  label: TextKey;
  kind: ColumnKind;
}

export interface PageListItem {
  id: string;
  label: TextKey;
  description?: TextKey;
  icon?: PageIconName;
  action?: PageAction;
}

interface BlockBase {
  id: string;
  title?: TextKey;
  note?: TextKey;
  actions?: readonly PageAction[];
  /** Beside the next block that is also half, on a wide screen. */
  width?: "half";
}

export type PageBlock = BlockBase &
  (
    | { type: "fields"; rows: readonly PageFact[] }
    | {
        type: "table";
        columns: readonly PageColumn[];
        card?: PageCard;
        rowActions?: readonly PageAction[];
        /** `view:<id>`: the page a row's name leads to. */
        open?: string;
        /**
         * The id of the action, among `actions`, that adds one more row: drawn
         * as the link at the foot of the table's card rather than beside its title.
         */
        foot?: string;
      }
    | { type: "timeline" }
    | { type: "stats"; items: readonly PageFact[] }
    | { type: "callout"; tone: BlockTone; body?: TextKey; action?: PageAction }
    | { type: "list"; items: readonly PageListItem[] }
    | { type: "form"; fields: readonly PageField[]; submit?: PageAction }
    /** A shape the renderer does not draw. The binding must bring the component. */
    | { type: "custom"; design: string }
  );

export interface PageTab {
  id: string;
  label: TextKey;
  /**
   * A tab that is another page of the panel: drawn after the others as a link
   * to it, with nothing under it here. Its `main` is empty.
   */
  href?: string;
  /** What the page `href` leads to reads, so a person it would refuse is not offered it. */
  operation?: Operation;
  main: readonly PageBlock[];
  side?: readonly PageBlock[];
}

export interface PageSection {
  id: string;
  title: TextKey;
  description?: TextKey;
  fields: readonly PageField[];
}

interface ViewBase {
  title: TextKey;
  subtitle?: TextKey;
  /** Where it lives, with its `[params]` still in it. */
  path: string;
  /** The view above this one. */
  back?: string;
  actions?: readonly PageAction[];
}

export interface PageListView extends ViewBase {
  kind: "list";
  search?: TextKey;
  /** Behind `⋯`, beside the page's buttons. */
  more?: readonly PageAction[];
  filters?: readonly { id: string; label: TextKey }[];
  /** The view a row's name leads to, as an action's `to`. */
  open?: string;
  columns: readonly PageColumn[];
  card?: PageCard;
  rowActions?: readonly PageAction[];
  /** What can be done to many rows at once. */
  bulk?: readonly PageAction[];
  /** A remark over the rows, on what is in the list. */
  callout?: { tone: BlockTone; body: TextKey };
  empty: { title: TextKey; body?: TextKey; icon?: PageIconName; action?: PageAction };
}

export interface PageRecordView extends ViewBase {
  kind: "detail" | "blocks";
  more?: readonly PageAction[];
  /** Above the tabs, whichever is open. The binding has it as `blocks.callout`. */
  callout?: PageBlock;
  tabs: readonly PageTab[];
}

export interface PageFormView extends ViewBase {
  kind: "form";
  /** Set when the same form edits a record: the page that does it. */
  editPath?: string;
  /** Behind `⋯`, beside the title: what an edit does besides saving. */
  more?: readonly PageAction[];
  sections: readonly PageSection[];
  side?: readonly PageBlock[];
  submit: PageAction;
}

/** A page the binding draws whole, under the heading the design gave it. */
export interface PageCustomView extends ViewBase {
  kind: "custom";
  submit?: PageAction;
}

export type PageView = PageListView | PageRecordView | PageFormView | PageCustomView;

export interface PageDialog {
  kind: "confirm" | "form";
  tone?: "danger";
  icon?: PageIconName;
  title: TextKey;
  body?: TextKey;
  callout?: { tone: BlockTone; body: TextKey };
  fields?: readonly PageField[];
  /** Blocks the design put in the dialog. Any of them needs a component. */
  design?: readonly string[];
  /** A word is typed before this can be confirmed. The binding says which. */
  typed?: true;
  confirm: PageAction;
  toast?: TextKey;
}

export interface PageConfig {
  id: string;
  /** Its entry in the navigation registry; absent when it is reached another way. */
  nav?: string;
  title: TextKey;
  /** Every operation the page may call. */
  operations: readonly Operation[];
  views: Readonly<Record<string, PageView>>;
  dialogs: Readonly<Record<string, PageDialog>>;
}

/** Every action a view offers, wherever it is drawn. */
export function actionsOf(view: PageView): PageAction[] {
  const found: PageAction[] = [...(view.actions ?? [])];
  const fromBlocks = (blocks: readonly PageBlock[] = []) => {
    for (const block of blocks) {
      found.push(...(block.actions ?? []));
      if (block.type === "table") found.push(...(block.rowActions ?? []));
      if (block.type === "callout" && block.action) found.push(block.action);
      if (block.type === "form" && block.submit) found.push(block.submit);
      if (block.type === "list") {
        for (const item of block.items) if (item.action) found.push(item.action);
      }
    }
  };
  if (view.kind === "list") {
    found.push(...(view.rowActions ?? []));
    if (view.empty.action) found.push(view.empty.action);
  } else if (view.kind === "form") {
    found.push(view.submit, ...(view.more ?? []));
    fromBlocks(view.side);
  } else if (view.kind === "custom") {
    if (view.submit) found.push(view.submit);
  } else {
    found.push(...(view.more ?? []));
    fromBlocks(view.callout && [view.callout]);
    for (const tab of view.tabs) {
      fromBlocks(tab.main);
      fromBlocks(tab.side);
    }
  }
  return found;
}

/** Every block of a view, in the order it is drawn. */
export function blocksOf(view: PageView): PageBlock[] {
  if (view.kind === "list" || view.kind === "custom") return [];
  if (view.kind === "form") return [...(view.side ?? [])];
  return [
    ...(view.callout ? [view.callout] : []),
    ...view.tabs.flatMap((tab) => [...tab.main, ...(tab.side ?? [])]),
  ];
}

/** Every field of a form view, section by section. */
export const fieldsOf = (view: PageFormView): PageField[] =>
  view.sections.flatMap((section) => [...section.fields]);

/** `/system/things/[code]` and `{ code: "a b" }` → `/system/things/a%20b`. */
/**
 * Whether every part an address needs is there. A row whose record has no
 * page of its own, such as a unit with no product, leads nowhere rather than
 * to an address nothing answers.
 */
export function canFillPath(pattern: string, params: Readonly<Record<string, string>>): boolean {
  return [...pattern.matchAll(/\[(\w+)\]|\{(\w+)\}/g)].every(([, route, operation]) => {
    const value = params[(route ?? operation)!];
    return value !== undefined && value !== "";
  });
}

export function fillPath(pattern: string, params: Readonly<Record<string, string>>): string {
  return pattern.replace(/\[(\w+)\]|\{(\w+)\}/g, (_, route?: string, operation?: string) => {
    const name = (route ?? operation)!;
    const value = params[name];
    if (value === undefined) throw new Error(`"${pattern}" needs a "${name}".`);
    return encodeURIComponent(value);
  });
}
