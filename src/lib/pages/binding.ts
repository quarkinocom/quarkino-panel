import type { ComponentType } from "react";

import type { StatusTone } from "@/components/ui/status-chip";
import type { AppError } from "@/lib/api/app-error";
import type { BulkRecordResult } from "@/lib/api/bulk";
import type { ListQuery } from "@/lib/api/list-query";
import type { Operation } from "@/lib/api/operations";
import type { FormValues } from "@/lib/forms/types";
import type { PersonHref } from "@/lib/navigation/usePersonHref";
import type { SavedView, SavedViewStore } from "@/lib/views/saved-view";

import type { PageIconName } from "./icons";

/**
 * What a screen says about its config: which response field each column reads,
 * which request field each input fills, and what each action sends.
 *
 * The callbacks are declared as methods on purpose. TypeScript compares a
 * method's parameters loosely, and that is what lets a binding written for one
 * record type sit in a `PageBinding` that holds screens of every type.
 */

/** Values of the `[params]` in the page's address, decoded. */
export type PageParams = Readonly<Record<string, string>>;

/** A word under the screen's `words`. */
export type Words = (key: string, values?: Record<string, string | number>) => string;

export interface Reading {
  words: Words;
  locale: string;
  /** An amount in its currency's smallest unit, as the server has it, in words to read. */
  money(minor: number, currency: string): string;
}

/** Pages an address alone does not decide: which one it is depends on the operator. */
export interface PageLinks {
  /** Somebody's page, or `null` for an operator who may open none. */
  person: PersonHref;
}

export interface Chip {
  label: string;
  tone: StatusTone;
}

export interface Titled {
  title: string;
  subtitle?: string | null;
  /**
   * The subtitle cut to one line, where it is a paragraph that would make every
   * row a block: the whole of it is still in the cell for a reader and a hover.
   */
  brief?: true;
  /** For a `thumb`: the picture beside the name. Without one, the place for it. */
  image?: string | null;
  /** For a `thumb`: the sign drawn where there is no picture. A file's, left out. */
  icon?: PageIconName;
}

/** What a cell shows. The config's `kind` says how; nothing at all is shown as missing. */
export type CellValue =
  string | number | boolean | null | undefined | Chip | readonly Chip[] | Titled;

export interface Fact<T> {
  value(record: T, reading: Reading): CellValue;
  /**
   * Said instead of the dash where there is no value, as a key under `words`:
   * this record's own word for the absence, such as *not shipped yet*.
   */
  empty?: string;
  /**
   * For a value that is an id, or chips that carry ids: the operation that
   * knows what each is called. One nobody can name keeps what it says.
   */
  names?: ChoiceSource;
}

/** The pieces of a request that depend on the record. */
export interface RequestParts {
  /** Fills the operation's `{parameters}`, over the page's own. */
  params?: PageParams;
  query?: Record<string, string>;
  body?: unknown;
  /** The version it was made from, for an operation that asks for one. */
  ifMatch?: string;
  /**
   * The key of the attempt, where the caller keeps one itself: for an operation
   * that also names the attempt in its body, the two have to be the same.
   */
  idempotencyKey?: string;
  /**
   * It carries a one-time ticket: where its opening could not be recorded, the
   * screen asks for another ticket instead of sending this one again.
   */
  once?: true;
  /**
   * The write ends the record the page shows (a draft that becomes an order, say),
   * and the caller goes elsewhere: what the page read is marked old but not read
   * again, since asking for it now is refused.
   */
  leaves?: boolean;
}

/** What a screen may do once a write has worked. */
export interface PageTools {
  /** To another view of the page. */
  go: (view: string, params?: PageParams) => void;
  open: (dialog: string, record?: unknown, name?: string) => void;
  /** Reads everything the page shows again. */
  refresh: () => void;
  switchLocale: (locale: string) => void;
  signOut: () => void;
}

/** One record, read by one operation. */
export interface RecordSource<T> {
  operation: Operation;
  params?(page: PageParams): PageParams;
  /** For a record that only a list answers: the ids to ask it for. `pick` takes the one. */
  query?(page: PageParams): Record<string, string>;
  /** The record inside the answer, where the answer wraps it. */
  pick?(answer: never, page: PageParams): T | undefined;
}

/** A list of records, paged by the server unless `pick` takes them all. */
export interface RowSource<Row> {
  operation: Operation;
  params?(page: PageParams): PageParams;
  /** For an operation that answers every row at once. */
  pick?(answer: never): readonly Row[];
  /** The filter a search is sent as, where the operation has no `q` of its own. */
  searchAs?: string;
  /** What the operation is always asked for, under what the operator asks. */
  query?(page: PageParams): Pick<ListQuery, "filters" | "sort">;
  rowId(row: Row): string;
  /** What this row is called, for a screen reader and for a confirmation. */
  rowName(row: Row, reading: Reading): string;
  /** The parameters of the row's own page. */
  rowParams?(row: Row): PageParams;
  /** For a list whose rows open a dialog: whether this one has anything to open it on. */
  opens?(row: Row): boolean;
  /** The operation refuses an order beside a search, so a search goes without one. */
  searchUnsorted?: true;
}

export interface ColumnBinding<Row> extends Fact<Row> {
  /**
   * With `names`: drawn only where they know more than one, for a column that
   * tells the rows of several owners apart and says nothing to one of them.
   */
  tellsApart?: true;
  /** Left out where no row has it: the server does not tell everybody. */
  optional?: true;
  /** The field the server sorts by. Left out where it does not sort by this. */
  sort?: string;
  /** For a `toggle`: the row actions that switch it on and off. */
  toggle?: { on: string; off: string };
}
export type ColumnBindings<Row> = Readonly<Record<string, ColumnBinding<Row>>>;

export interface FieldChoice {
  value: string;
  label: string;
  /** A second line under it, where the control draws its options as rows. */
  description?: string;
}

/** The options another operation answers. */
export interface ChoiceSource {
  operation: Operation;
  /**
   * For `names`, where there are too many records to read them all: the filter
   * that takes ids, and only those the rows on the screen carry are asked for.
   */
  byIds?: string;
  /** `about` is the record the form is about, for a dialog over a row. */
  params?(page: PageParams, about: never): PageParams;
  /** What the operation is always asked for, by the record the form is about, if any. */
  query?(page: PageParams, about: never): Pick<ListQuery, "filters" | "sort">;
  /** For an operation that answers every row at once. */
  pick?(answer: never): readonly unknown[];
  /**
   * `null` leaves the row out. `about` is the record the form is about, if any;
   * `values` are what the form holds now, by request property, for a field that
   * `follows` them, and empty everywhere else.
   */
  choice(
    row: never,
    page: PageParams,
    about: never,
    reading: Reading,
    values: FormValues,
  ): FieldChoice | null;
}

/** One column of a `repeater`. */
export interface RowCellBinding {
  /** The property of each row in the request. */
  name: string;
  /** Plain text where it is left out. */
  kind?: "text" | "number" | "check" | "select";
  options?(reading: Reading, about: never): FieldChoice[];
  /** Latin text, whatever the page's direction. */
  ltr?: true;
  min?: number;
  max?: number;
  /** For a `text` cell: what its value must match. */
  pattern?: string;
  /** Filled in on every row that has anything in it. */
  required?: true;
  /** No two rows hold the same value here. */
  unique?: true;
  /** The `name` of a cell this one is left empty beside, on a row where that one holds a value. */
  apartFrom?: string;
  /** Not offered on a row like this one, and what it held is not looked at. */
  absentOn?(row: Readonly<Record<string, unknown>>): boolean;
}

export interface FieldBinding {
  /** The request's property. A server's complaint about it lands on this field. */
  name: string;
  /**
   * What each of the config's options sends, by the option's id. With `choices`,
   * the ones named here stand before those the server gives.
   */
  values?: Readonly<Record<string, string>>;
  /**
   * With `choices`, for a value that is its own name: one they do not hold, or
   * that this role may not read, stays among them instead of showing as empty.
   */
  keepsOwn?: true;
  /** Options the binding itself makes, where neither the config nor a read has them. */
  options?(reading: Reading): FieldChoice[];
  /** Options read from another operation. */
  choices?: ChoiceSource & {
    /** Too many to list: the operator types and the operation searches. */
    search?: {
      /** What is offered before anything is typed. */
      first?: Pick<RowSource<never>, "operation" | "params" | "query">;
      /** What the form opens on, which no search has found yet: one, or each of several. */
      chosen?(about: never, reading: Reading): FieldChoice | readonly FieldChoice[] | null;
    };
  };
  rules?: {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    pattern?: string;
    /**
     * What a value that misses `pattern`, or a `repeater`'s row that is not taken, is
     * told, as a key under `words`.
     * Left out, the field's help says it, and the generic sentence only when
     * the field has no help either.
     */
    patternMessage?: string;
    /** The `name` of the field this one repeats. */
    equals?: string;
  };
  autocomplete?: string;
  /** Instead of the design's word on it: asked for always and needed only sometimes, or the other way. */
  required?: boolean;
  /**
   * What else its control reads: a range's unit, the languages of a translation.
   * `values` are the form's own as they stand, by request property; a config
   * that reads them asks for `follows`.
   */
  config?(reading: Reading, about: never, values: FormValues): Readonly<Record<string, unknown>>;
  /**
   * It reads the rest of the form, so it is drawn again as that changes: its
   * `config` and each of its `choice`s are given what the form holds now, so a
   * control can read another field and the options of one field can be those of
   * another's pick.
   */
  follows?: true;
  /**
   * A control registered by name (`registerField`) that draws this field in place of
   * its kind's own: a setting whose shape no kind of field has. `PAGE_TIME` is the
   * panel's own, for a time of day held as `HH:mm`.
   */
  control?: string;
  /** For a `repeater`: its columns by id. `rules.min` and `rules.max` count the rows. */
  columns?: Readonly<Record<string, RowCellBinding>>;
  /** For a `repeater`: what a new row starts with. */
  newRow?: Readonly<Record<string, unknown>>;
  /**
   * What else the server calls this field in a refusal: an error key, or another
   * name. A name stands for everything inside it too: `config.options` is also
   * `config.options[2].value`.
   */
  errors?: readonly string[];
  /** Which of its options a refusal is about, and how each is then called, under `words`, given `name`. */
  refusedOptions?: { of(error: AppError): readonly string[]; words: string };
  /**
   * For `choices` this role may not read: why its options are not there, and what
   * each one it holds is called, by its `number`. Both are keys under `words`. The
   * field is shown as it stands and left out of what is sent.
   */
  unread?: { help: string; name: string };
  /** Drawn, checked and sent only while the rest of the form, by request property, says so. */
  when?(values: FormValues): boolean;
  /** Shown and not to be changed while the rest of the form, by request property, says so. */
  held?(values: FormValues): boolean;
  /** Shown and not sent when the form edits a record. */
  createOnly?: true;
  /**
   * Why this record holds the field as it is, in place of its help: the default
   * one stays the default until another is made it. It is shown and not changed.
   */
  locked?(about: never, reading: Reading): string | null;
}
export type FieldBindings = Readonly<Record<string, FieldBinding>>;

export interface ListBinding<Row> extends RowSource<Row> {
  kind: "list";
  columns: ColumnBindings<Row>;
  /** The config's filters, by id: the `ListQuery.filters` key and its options. */
  filters?: Readonly<
    Record<
      string,
      {
        key: string;
        /** The days between which the list's own date falls, where its operation takes them. */
        range?: true;
        /** `rows` are all there are, where the operation answers every row at once. */
        options?(reading: Reading, rows: readonly Row[]): FieldChoice[];
        /** Options read from another operation, after those of `options`. */
        choices?: ChoiceSource;
        /** For rows read all at once: whether this one is what was asked for. */
        holds?(row: Row, value: string): boolean;
        /**
         * The value that shows rows the list leaves out unless asked: the
         * switched-off ones, say. An empty list that has not asked for it says
         * that something may be hidden, and offers to show it.
         */
        reveals?: string;
        /**
         * The `ListQuery.filters` keys the server refuses beside this one:
         * choosing this clears them.
         */
        excludes?: readonly string[];
      }
    >
  >;
  /** For rows read all at once: the text a search looks in. */
  searchText?(row: Row, reading: Reading): string;
  /** What stands in the search box, where it depends on what the list is narrowed to. */
  searchHint?(query: ListQuery, reading: Reading): string | undefined;
  /** For an operation that only searches: what to say before it is asked, under `words`. */
  needsSearch?: string;
  /** The filter `needsSearch` waits for, where it is not the search box: a key of `ListQuery.filters`. */
  waitsFor?: string;
  /** `needsSearch` waits for both ends of the list's days instead: the operation answers none without. */
  waitsForDays?: true;
  bulk?: BulkBinding;
  /**
   * Beside the list's title, as a record's chips are beside its own. Hidden from
   * a reader, so the heading stays the page's name: what they say has to be said
   * in the subtitle too.
   */
  chips?(reading: Reading): Chip[];
  /** The views an operator saves over this list, kept by the server and shown as tabs. */
  savedViews?: SavedViewsBinding;
  /**
   * Drawn above the list and its filters: a control of the screen's own that sets
   * what the list asks for, such as the one person an operation needs.
   */
  Above?: ComponentType<{ query: ListQuery; onQueryChange: (next: ListQuery) => void }>;
  /**
   * For rows read all at once: one of `filters`, drawn as tabs above the list —
   * "all", then each of its options, each with how many rows it holds. The
   * filter stays the one thing that narrows; the tabs only set it.
   */
  tabsFrom?: string;
  /**
   * The line under the title — `۷ کمپین • ۲ در جریان` — each part the total
   * the server gives for the list under some filters. The first is the whole
   * list and the line waits for it. Only a real total is drawn: a list that
   * pages by cursor or answers a capped few counts nothing, and shows no line.
   */
  counts?: readonly CountBinding[];
  /** One more part of that line, which is no count of rows: the size of the files, say. */
  counted?: {
    source: RecordSource<unknown>;
    /** `null` where the server did not say. */
    value(answer: never, reading: Reading): string | null;
  };
  /**
   * How many rows the list has under each of its own names, for the endpoints
   * that count them (`?counts=`): a button each above the list, that narrows it
   * to those rows. Asked in one request, and not again for another page.
   */
  figures?: readonly FigureBinding[];
}

/** One figure over a list. */
export interface FigureBinding {
  /** What the endpoint calls it. */
  name: string;
  /** Its label, under `words`. */
  words: string;
  /** The filter the endpoint counts it by, which pressing it sets. */
  filter: { key: string; value: string };
  tone?: Chip["tone"];
}

/** One part of a list's count line. */
export interface CountBinding {
  /** Under `words`, given `count`. */
  words: string;
  /**
   * The rows counted, by `ListQuery.filters` key. Sent to the server for a
   * paged list; for rows read all at once, held by the filter's `holds`.
   */
  filters?: Readonly<Record<string, string | number | boolean>>;
}

/**
 * Saved views over a list: where they are read from and how they are written.
 * The screen knows the server's operations and its answer's shape; the page
 * only draws the tabs.
 */
export interface SavedViewsBinding {
  /** The list's name on the server. */
  resource: string;
  /**
   * Reads this list's views; `pick` turns the answer into views. Left out with
   * `store`, the list has only its `presets`: tabs the board draws over a list
   * the server keeps no views for.
   */
  source?: RecordSource<readonly SavedView[]>;
  /**
   * How many rows each view answers, by the view's id, read once the views are
   * drawn. `null` is a view the server could not count, and shows no number.
   */
  counts?: RecordSource<Readonly<Record<string, number | null>>>;
  /** Writes them through the page's `perform`, so a write reads the page again. */
  store?(perform: (operation: Operation, parts?: RequestParts) => Promise<unknown>): SavedViewStore;
  /**
   * Views every operator has without saving any, drawn first, as the board
   * draws a list's tabs. Each is counted by asking `operation` for one row;
   * left out, where a list has no total to give, the tabs have no number.
   */
  presets?: {
    operation?: Operation;
    /** What the list is always asked for, which the count of each view is asked for too. */
    query?(page: PageParams): Pick<ListQuery, "filters">;
    items: readonly SavedViewPreset[];
  };
  /**
   * What the tab of no view at all is called, under `words`, where the server
   * answers a part of the rows until it is asked for the rest. Left out: "all".
   */
  everything?: string;
}

/** A view the screen ships: a name and what it asks the list. */
export interface SavedViewPreset {
  id: string;
  /** What it is called, under `words`. */
  label: string;
  /** The list's filters, given who is signed in; `null` leaves the tab out. */
  filters: (me: string | undefined) => Readonly<Record<string, string>> | null;
  /** `PRIVATE` for one that is about the operator alone, which says so with a padlock. */
  scope?: "PRIVATE";
}

/** The acts on many rows at once, each row answered for by itself. */
export interface BulkBinding {
  /** Takes the act and the ids, and answers for each id. */
  operation: Operation;
  /**
   * Answers which of the acts this operator may do. Left out, every act is
   * offered to whoever may run `operation`.
   */
  offered?: Operation;
  /** Fills both operations' `{parameters}`. */
  params: PageParams;
  /**
   * The request for one batch, for an operation that takes another body than
   * `{ action, ids, params }`: given the server's name for the act, and what was
   * asked for before it.
   */
  request?(
    action: string,
    ids: readonly string[],
    params?: Readonly<Record<string, unknown>>,
  ): RequestParts;
  /** How each id came out, for an answer that says it in its own words. */
  results?(answer: unknown): readonly BulkRecordResult[];
  /** The server's own name for each of the config's acts, by id. */
  acts: Readonly<Record<string, string>>;
  /** Each act is called what `offered` calls it, in the reader's language. */
  namedByServer?: true;
  /** How many rows one request may name. */
  most: number;
  /** The word that counts the rows, under `words`: it is given `count`. */
  subject: string;
  /** The operation takes `dryRun`: each act can be rehearsed first, and writes nothing. */
  rehearses?: true;
  /** For an act that destroys, by its id: what its question says, and the word to type. */
  warns?: Readonly<Record<string, { body: string; typed?: string }>>;
  /**
   * An act that is asked and sent by a dialog of the page's, by the act's id: the dialog
   * is given the rows as `{ ids }`.
   */
  opens?: Readonly<Record<string, string>>;
  /** What an act asks for before it runs, by the act's id; sent as `params`. */
  asks?: Readonly<Record<string, readonly BulkAskBinding[]>>;
}

/** One value a bulk act needs: a status to set, a label to apply. */
export interface BulkAskBinding {
  /** Its name in `params`. */
  key: string;
  /** What it is called, under `words`. */
  label: string;
  /** A choice by default; the others are typed, and sent as what they are. */
  kind?: "select" | "text" | "number" | "datetime";
  /** One line under it, under `words`. */
  help?: string;
  /** Where a choice's options come from. */
  choices?: ChoiceSource;
  /** Or the choices themselves, when they are fixed: a status the contract lists. */
  options?: (reading: Reading) => readonly FieldChoice[];
  /**
   * The options are those of the first ticked row: its id fills the
   * operation's `{id}`. The others may not have them, and say so row by row.
   */
  ofFirst?: true;
  optional?: true;
}

export interface RecordBinding<T> {
  kind: "record";
  source: RecordSource<T>;
  /** Left out, the page is called what the config calls it. */
  title?(record: T, reading: Reading): string;
  subtitle?(record: T, reading: Reading): string;
  chips?(record: T, reading: Reading): Chip[];
  /** By `<tab>.<block>`, and `callout` for the one above the tabs. */
  blocks: Readonly<Record<string, BlockBinding>>;
  /**
   * A hook saying whether this record's kind takes the page at all: `null`
   * when it does, the reason in the operator's words when it does not, and
   * `undefined` while that is still being asked. A page it does not take is
   * the reason alone, with nothing offered to do on it; a page of blocks only.
   */
  useClosed?(record: T, reading: Reading): string | null | undefined;
  /**
   * Refusals to read the record that are a page of their own, by `error.key`: one
   * that was merged into another, say. Drawn in place of the record.
   */
  refused?: Readonly<Record<string, ComponentType<{ error: AppError }>>>;
  /**
   * How many each tab holds, by the tab's id, drawn beside its name. Read on its
   * own, so a tab whose count failed is still a tab. `null` shows no number.
   */
  counts?: RecordSource<Readonly<Record<string, number | null>>>;
  /**
   * A hook naming the tabs this record has nothing for, by id: prices on a type
   * that is not sold. Asked before the record is there too, with nothing.
   */
  useHiddenTabs?(record: T | undefined): readonly string[];
  /** A count beside a tab's name, by the tab's id, read on its own. `null` shows none. */
  tabCounts?: Readonly<Record<string, RecordSource<number | null>>>;
  /**
   * The count beside a tab's name, by tab id: a number the record carries, or
   * `false` for none. Left out, a tab holding one table is counted by that
   * table's total.
   */
  badges?: Readonly<Record<string, ((record: never) => number | null | undefined) | false>>;
}

/** What a dialog is opened with when the server wants to be told twice. */
export interface AskedAgain<T> {
  record: T;
  /** What the form sent. */
  values: FormValues;
  /** Why it was refused, in the operator's language. */
  reason: string;
}

export interface FormBinding<T> {
  kind: "form";
  fields: FieldBindings;
  /** A record the new one starts from, where the address names one. */
  from?(page: PageParams): RecordSource<T> | undefined;
  initial?: FormValues;
  /** Instead of `initial`, where it depends on that record. */
  initialFrom?(from: T | undefined): FormValues;
  /** Left out only where the form never creates. `from` is the record it started from, if any. */
  request?(
    values: FormValues,
    page: PageParams,
    from: T | undefined,
    reading: Reading,
  ): RequestParts;
  /** Left out, the operator goes back to the view above. */
  after?(answer: never, tools: PageTools): void;
  /** Where a refusal leads, as a link over the form: to the one that is there already, say. */
  leadsTo?(
    error: AppError,
    reading: Reading,
  ): { label: string; view: string; params?: PageParams } | null;
  /** The same form on an existing record. The words are keys under `words`. */
  edit?: {
    source: RecordSource<T>;
    operation: Operation;
    name(record: T): string;
    initial(record: T, reading: Reading): FormValues;
    request(values: FormValues, page: PageParams, record: T, reading: Reading): RequestParts;
    /** Beside the title: where the record has got to, as its own page says it. */
    chips?(record: T, reading: Reading): Chip[];
    /** Left out, the view is only ever an edit and has the words itself. */
    title?: string;
    submit?: string;
    toast?: string;
    /**
     * Refusals that a second yes gets past, by `error.key`: the dialog that asks
     * for it, opened with an `AskedAgain`. The form keeps what was typed.
     */
    asksAgain?: Readonly<Record<string, string>>;
    /**
     * The dialog to answer before anything is sent, or `null`: a change whose
     * harm the server does not refuse. It is opened with an `AskedAgain`, and
     * what it confirms is its own to send.
     */
    asksFirst?(values: FormValues, record: T): string | null;
    /**
     * For a record the server keeps no version of: whether somebody saved it
     * since the form was opened on `held`. It is read again before a save, and
     * one that moved is not written over: the form says so and keeps what was typed.
     */
    movedOn?(held: T, now: T | undefined): boolean;
  };
  /** Drawn above the form: the tabs of pages about one record, say. */
  Above?: ComponentType;
  /** Blocks beside the form, by id. */
  blocks?: Readonly<Record<string, BlockBinding>>;
}

export interface CustomViewBinding {
  kind: "custom";
  Component: ComponentType;
  /** Said under the title in place of the config's subtitle, where it needs what only a hook knows. */
  Subtitle?: ComponentType;
}

export type ViewBinding =
  ListBinding<unknown> | RecordBinding<unknown> | FormBinding<unknown> | CustomViewBinding;

/** `source` is the page's own record unless the block reads another. */
interface Sourced<T> {
  source?: RecordSource<T>;
}

export interface FieldsBlockBinding<T> extends Sourced<T> {
  kind: "fields";
  rows: Readonly<Record<string, Fact<T>>>;
}
export interface StatFact<T> extends Fact<T> {
  /** A word under the figure, as a chip: what the figure means, or why it is worth a look. */
  chip?(record: T, reading: Reading): Chip | null | undefined;
}
export interface StatsBlockBinding<T> extends Sourced<T> {
  kind: "stats";
  items: Readonly<Record<string, StatFact<T>>>;
}
export interface TableBlockBinding<Row> extends RowSource<Row> {
  kind: "table";
  columns: ColumnBindings<Row>;
  /** Said where there are no rows, as a key under `words`. */
  empty: string;
  /** One choice over the rows, sent as a filter: its words are keys under `words`. */
  narrowedBy?: { key: string; label: string; all: string; choices: ChoiceSource };
  /** The days between which its operation's own date falls: what they are called, under `words`. */
  within?: string;
}
export interface TimelineEntry {
  title: string;
  /** Who, from where: one line under it. */
  detail?: string | null;
  at: string;
}
export interface TimelineBlockBinding<Row> extends RowSource<Row> {
  kind: "timeline";
  entry(row: Row, reading: Reading): TimelineEntry;
  empty: string;
}
export interface CalloutBlockBinding<T> extends Sourced<T> {
  kind: "callout";
  when?(record: T): boolean;
  values?(record: T, reading: Reading): Record<string, string | number>;
}
export interface ListBlockBinding<T> extends Sourced<T> {
  kind: "list";
  items: Readonly<
    Record<
      string,
      {
        when?(record: T): boolean;
        chip?(record: T, reading: Reading): Chip | null;
        /** Instead of the action's own words. */
        actionLabel?(record: T, reading: Reading): string | null;
      }
    >
  >;
}
export interface FormBlockBinding<T> extends Sourced<T> {
  kind: "form";
  fields: FieldBindings;
  initial(record: T): FormValues;
  request(values: FormValues, page: PageParams, record: T): RequestParts;
  after?(values: FormValues, tools: PageTools): void;
}
export interface CustomBlockBinding {
  kind: "custom";
  /** `record` is the page's own. */
  Component: ComponentType<{ record: never }>;
  /**
   * Rows the page puts in one card, under the block's title and actions with a
   * line beneath them, as the boards draw a list. Left out, the component draws
   * its own frame: a `BlockCard`, which takes the head, or a grid of cards.
   */
  framed?: boolean;
}

export type BlockBinding =
  | FieldsBlockBinding<unknown>
  | StatsBlockBinding<unknown>
  | TableBlockBinding<unknown>
  | TimelineBlockBinding<unknown>
  | CalloutBlockBinding<unknown>
  | ListBlockBinding<unknown>
  | FormBlockBinding<unknown>
  | CustomBlockBinding;

/** Where the operator is. Left out where nothing says it, as in a backend with one workspace. */
export interface Place {
  workspaceId?: string | null;
  /** Who is signed in: for an action about themselves. */
  me?: string;
}

/** What a dialog that a refused action leads to is opened with. */
export interface ActionRefused<T> {
  record: T;
  /** The server's own sentence. */
  reason: string;
}

export interface ActionBinding<T> {
  /**
   * Whether this record has the action at all. `known` is what
   * `PageBinding.useKnown` answers, and `place` the workspace the operator acts in.
   */
  when?(record: T, known: unknown, place: Place): boolean;
  /**
   * For an action that calls its operation itself: by `error.key`, the dialog a
   * refusal leads to, opened with an `ActionRefused`.
   */
  refusedTo?: Readonly<Record<string, string>>;
  /** For an action that calls its operation itself. */
  request?(record: T, page: PageParams, asked?: ListQuery, place?: Place): RequestParts;
  after?(record: T, tools: PageTools): void;
  /** Values for its toast's words, which only the answer has. */
  answered?(answer: never): Record<string, string | number>;
  /** What sends it back, for an action that is reversible: its toast then offers an undo. */
  undo?(record: T, page: PageParams): RequestParts;
  /** For an action that leads to a page: what its address carries along. */
  query?(record: T, page: PageParams): Record<string, string>;
  /**
   * Another screen's page, for an action that opens one, or an address outside the
   * panel: a phone number, a map. `null` where this record has none.
   */
  href?(record: T, page: PageParams, links: PageLinks): string | null;
  /** What it puts on the clipboard, and nothing is sent. `null` where this record has none. */
  copies?(record: T, reading: Reading): string | null;
  /**
   * For a switch's action this record does not have: why it keeps its state. The
   * switch is then drawn at full strength, read-only, with this as its description,
   * rather than faded as one this operator may not touch.
   */
  held?(record: T, reading: Reading): string | null;
}

/** Values for the `{name}` and its like in a dialog's words. `name` is there already. */
interface Named<T> {
  values?(record: T, reading: Reading): Record<string, string | number>;
}

/** A page that has what a refusal is about, for whoever may read it. */
export interface Lead {
  operation: Operation;
  href: string;
  label: string;
}

/** What a dialog named under `refusals` is opened with. */
export interface Refusal<T = unknown> {
  error: AppError;
  record: T;
}

export interface ConfirmDialogBinding<T> extends Named<T> {
  kind: "confirm";
  /** `asked` is what the list shows now, for an action above one. */
  request(record: T, page: PageParams, asked?: ListQuery): RequestParts;
  /** What is typed before a dialog the config calls `typed` can be confirmed. */
  typed?(record: T): string;
  after?(answer: never, tools: PageTools, record: T, page: PageParams): void;
  /** More values for the toast's words, which only the answer has. */
  answered?(answer: never): Record<string, string | number>;
  /**
   * Refusals that are more than a sentence, by `error.key`: the dialog that says
   * them, opened with a `Refusal` in place of this one.
   */
  refusals?: Readonly<Record<string, string>>;
  /** Where what stands in the way can be seen, out of a refusal that names it. */
  leads?(error: AppError, record: T, reading: Reading): readonly Lead[];
  /**
   * The `error.key`s that say there is nothing left to do: somebody was faster.
   * The dialog closes, the operator is told, and the page is read again.
   */
  overtaken?: readonly string[];
}

export interface FormDialogBinding<T> extends Named<T> {
  kind: "form";
  fields: FieldBindings;
  initial?(record: T): FormValues;
  request(values: FormValues, page: PageParams, record: T): RequestParts;
  /** A sentence about what the form holds now, above its fields. */
  says?(values: FormValues, record: T, reading: Reading): string | null;
  /**
   * The `error.key`s after which there is nothing to send again: somebody was
   * faster, or it is too soon. The server's sentence takes the form's place, and
   * the page is read again.
   */
  overtaken?: readonly string[];
  /**
   * Refusals that are more than a sentence, by `error.key`: the dialog that says
   * them, opened with a `Refusal` in place of this one.
   */
  refusals?: Readonly<Record<string, string>>;
  /** More values for the toast's words, which only the answer has. */
  answered?(answer: never): Record<string, string | number>;
  /**
   * By `error.key`, for a refusal whose sentence speaks to somebody else, such as
   * the customer: what the operator is told in its place, as a key under `words`,
   * and the request's property it is about.
   */
  saysInstead?: Readonly<Record<string, { field: string; words: string }>>;
  /** Said after the server's own sentence, for a refusal that has more to tell than its message. */
  saysAlso?(error: AppError, reading: Reading): string | null;
  /** `values` are what was sent, for a dialog that leads to another about the same thing. */
  after?(answer: never, tools: PageTools, values: FormValues): void;
}

export interface CustomDialogProps {
  /** What the dialog was opened with. */
  record: unknown;
  onClose: () => void;
}

export interface CustomDialogBinding {
  kind: "custom";
  Component: ComponentType<CustomDialogProps>;
}

export type DialogBinding =
  ConfirmDialogBinding<unknown> | FormDialogBinding<unknown> | CustomDialogBinding;

export interface PageBinding {
  /** What it writes decides what the menu holds, so the menu is read again after each write. */
  movesMenu?: true;
  /** What the page's own record is called in its dialogs and menus, where not its title. */
  recordName?(record: never): string | undefined;
  views: Readonly<Record<string, ViewBinding>>;
  /**
   * A hook for actions that depend on more than their record: what it answers is
   * given to each action's `when`. Nothing while it is on its way, or where this
   * role may not read it.
   */
  useKnown?(): unknown;
  /** By the action's id, wherever on the page it is. */
  actions?: Readonly<Record<string, ActionBinding<unknown>>>;
  /** Of those, the ones no config has: actions of a view a component draws by hand. */
  drawsItself?: readonly string[];
  dialogs?: Readonly<Record<string, DialogBinding>>;
}
