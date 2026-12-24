/**
 * Sample content for the catalogue's previews.
 *
 * Not UI copy, and deliberately not translated. `i18n` draws the line: a fake
 * name or an invented project is **data standing in for a server response**,
 * and a Persian catalogue full of translated placeholder names would have to be
 * re-edited every time the placeholder changed. The panel's own words — labels,
 * buttons, headings — go through `messages/*.json` as always.
 *
 * This file is the reason `check-hardcoded-strings.mjs` exempts it by name,
 * the same way it exempts `src/demo/`.
 */

import type { ListScope } from "@/components/ui/list-scope";
import type { StatusReadoutItem } from "@/components/ui/status-readout";
import type { SummaryFigure } from "@/components/ui/summary-figure";
import type { DescribedField } from "@/lib/pages/described-fields";
import type { TreeNode } from "@/lib/tree/model";

/**
 * The instant every fixture in this file is read against.
 *
 * A fixture with a fixed date and a component that reads the wall clock is a
 * cell that says "3 hours ago" on the day it was written and "last year" on
 * the day somebody reviews it — so the committed screenshot depicts a page
 * nobody has ever seen. That is not hypothetical: `e2e/visual.spec.ts` pins a
 * clock of its own, `page.clock.setFixedTime` reaches the **browser** and not
 * the Next.js server that rendered the HTML, and the only reason the baseline
 * held still was React throwing the server's tree away and re-rendering. Two
 * of the 111 catalogue pages logged *"Hydration failed"* on every visual run
 * for it.
 *
 * So the pin belongs to the fixture, where the dates are, and it is handed to
 * a cell's subtree through `ClockProvider`. Chosen a few hours after the
 * newest date below, so the four audit events read as hours, hours, days and
 * days rather than all alike.
 */
export const CATALOG_NOW = Date.UTC(2026, 7, 31, 12, 0);

export const sampleOptions = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Bravo" },
  { value: "c", label: "Charlie" },
];

export const sampleMenuItems = ["Rename", "Duplicate"];

/**
 * Eight names in a fixed reading order, for the components that are *about* the
 * order rather than about the rows.
 *
 * The NATO alphabet, continuing `sampleOptions`, because two things are needed
 * at once: a reader must be able to say whether the third row is now the first,
 * and the names must not be sortable-looking in themselves — "Item 1, Item 2"
 * makes a rearranged list read as a broken one rather than as a rearranged one.
 */
export const sampleOrder = [
  "Alpha",
  "Bravo",
  "Charlie",
  "Delta",
  "Echo",
  "Foxtrot",
  "Golf",
  "Hotel",
];

export const samplePerson = {
  name: "Ada Lovelace",
  avatar: "/images/user/user-01.jpg",
  email: "ada@example.org",
};

/**
 * A set of peers longer than any row can draw, for the components that show a
 * few and count the rest.
 *
 * Six, because three drawn plus a remainder of three is the case worth looking
 * at: a remainder of one is drawn rather than counted, so five would never
 * reach the panel this fixture exists to open.
 */
export const sampleTeam = [
  { label: "Ada Lovelace", image: "/images/user/user-01.jpg" },
  { label: "Grace Hopper", image: "/images/user/user-02.jpg" },
  { label: "Katherine Johnson", image: "/images/user/user-03.jpg" },
  { label: "Alan Turing", image: "/images/user/user-04.jpg" },
  { label: "Barbara Liskov", image: null },
  { label: "Edsger Dijkstra", image: "/images/user/user-05.jpg" },
];

/** The same shape with no pictures — a list of labels rather than of people. */
export const sampleTags = [
  { label: "Archived" },
  { label: "Reviewed" },
  { label: "Escalated" },
  { label: "Duplicate" },
  { label: "Waiting" },
];

/**
 * Twelve readings, oldest first, for a trend in the space of a cell.
 *
 * They rise, dip and recover rather than climbing steadily: a monotonic series
 * draws a straight line, which is the one shape that proves nothing about a
 * component whose whole job is showing where a series turned.
 */
export const sampleTrend = [42, 46, 44, 51, 58, 55, 49, 52, 61, 68, 64, 72];

/**
 * A machine-generated value an operator has to quote back to somebody: Latin,
 * mixed case, and no break opportunity in it.
 */
export const sampleReference = "TRK-8F2C41AB";

/**
 * The two sample rows, each by name as well as in the list.
 *
 * A cell that composes the rows one at a time rather than mapping them reaches
 * for a particular one, and a name is what makes that row certain to exist. The
 * list is built from the two, so it cannot disagree with them.
 */
export const sampleRowOne = { id: 1, name: "Lindsey Curtis", project: "Agency Website" };
export const sampleRowTwo = { id: 2, name: "Kaiya George", project: "Technology" };

export const sampleRows = [sampleRowOne, sampleRowTwo];

/**
 * A record identifier with no break opportunity anywhere in it.
 *
 * The shape that takes the page's horizontal scroll with it the moment a flex
 * child is missing `min-w-0` — a key, a hash, a machine name. Deliberately
 * unhyphenated: a hyphen is a break opportunity, so a dashed identifier wraps
 * on its own and proves nothing about the component holding it. Forty
 * characters, which is wider than any catalogue cell.
 */
export const sampleIdentifier = "9f4c8ab2e1d84c07b3a95f2610de44887c1e5a30";

export const sampleVideo = {
  id: "dQw4w9WgXcQ",
  title: "Product tour",
};

/**
 * A local image, with the dimensions it actually has.
 *
 * Local because the source this came from pointed at a third-party host, and a
 * fixture that fetches one flakes every offline gate run and puts a request to
 * somebody else's server on every catalogue page view. The dimensions are here
 * rather than guessed at the call site because `next/image` wants real pixels —
 * `Avatar` records what guessing them costs.
 */
export const sampleImage = {
  src: "/images/cards/card-02.png",
  width: 576,
  height: 360,
};

/**
 * A short deck of pictures, for the component that steps through one.
 *
 * Local for the reason `sampleImage` is local, and three rather than the four
 * the source used because three is what this repo actually has: a fourth would
 * have meant either repeating one — which makes a carousel look broken while
 * it works — or fetching from somebody else's host on every catalogue view.
 */
export const sampleGallery = [
  { src: "/images/cards/card-01.png", width: 576, height: 360 },
  { src: "/images/cards/card-02.png", width: 576, height: 360 },
  { src: "/images/cards/card-03.png", width: 576, height: 360 },
];

export const sampleRequestId = "req_8f2c41ab";

/**
 * A sequence of stages with no product in it.
 *
 * The point `StatusSteps` has to demonstrate is that a state machine is the
 * same shape whatever it is tracking, so the sample deliberately reads as
 * *any* pipeline rather than as one product's.
 */
export const sampleStages = [
  { id: "queued", label: "Queued" },
  { id: "running", label: "Running", description: "Started 4 minutes ago" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
];

/**
 * Three bulk actions with no product in them.
 *
 * They stand in for what `GET /admin/bulk/{resource}/actions` returns —
 * `action` and `label`, already localised by the server — plus the three flags
 * the caller has to declare because that endpoint does not: destructive,
 * requires a reason, supports a dry run.
 */
export const sampleBulkActions = [
  { action: "approve", label: "Approve", supportsDryRun: true },
  { action: "archive", label: "Archive" },
  { action: "purge", label: "Purge", destructive: true, requiresReason: true },
];

/** A partial success: the state a hand-rolled bulk implementation collapses. */
export const samplePartialResult = {
  action: "approve",
  processed: 5,
  succeeded: 3,
  failed: 2,
  dryRun: false,
  results: [
    { id: "rec_0001", ok: true },
    { id: "rec_0002", ok: false, error: "Already in that state" },
    { id: "rec_0003", ok: true },
    { id: "rec_0004", ok: false },
    { id: "rec_0005", ok: true },
  ],
};

/**
 * Field metadata as Quarkino's `field-metadata` endpoints describe it, using
 * the types `field-extension.tsx` registers from outside the base.
 *
 * `label` and `help` are server text in the real thing — already localised per
 * request — which is why they are not translated here either.
 */
export const sampleFieldMetadata: Record<string, unknown>[] = [
  {
    key: "title",
    type: "DEMO_TEXT",
    kind: "string",
    label: "Title",
    help: "Shown wherever this record is listed.",
    required: true,
    config: { minLength: 3, maxLength: 60 },
  },
  {
    key: "slug",
    type: "DEMO_TEXT",
    kind: "string",
    label: "Slug",
    required: true,
    config: { pattern: "^[a-z0-9-]+$" },
  },
  {
    key: "summary",
    type: "DEMO_TEXTAREA",
    kind: "string",
    label: "Summary",
    required: false,
    config: { maxLength: 120 },
  },
  {
    key: "featured",
    type: "DEMO_BOOLEAN",
    kind: "boolean",
    label: "Featured",
    required: false,
    config: {},
  },
  {
    key: "address",
    type: "DEMO_GROUP",
    kind: "structured",
    label: "Address",
    required: false,
    config: {},
    fields: [
      { key: "city", type: "DEMO_TEXT", kind: "string", label: "City", required: true, config: {} },
      {
        key: "postcode",
        type: "DEMO_TEXT",
        kind: "string",
        label: "Postcode",
        required: false,
        config: { pattern: "^[0-9]{5}$" },
      },
    ],
  },
];

/**
 * A repeatable group, appended so the catalogue shows add and remove.
 *
 * Its rows index in the validation paths — `contacts.1.name` — exactly as
 * `AppError.fields` does, which is what lets a server rejection land on the
 * right row of the right group.
 */
sampleFieldMetadata.push({
  key: "contacts",
  type: "DEMO_GROUP",
  kind: "structured",
  label: "Contacts",
  required: false,
  repeatable: true,
  config: {},
  fields: [
    { key: "name", type: "DEMO_TEXT", kind: "string", label: "Name", required: true, config: {} },
    { key: "role", type: "DEMO_TEXT", kind: "string", label: "Role", required: false, config: {} },
  ],
});

/**
 * A field the server named in the other script, which is the normal case rather
 * than an exotic one: field metadata is the backend's, and neither of the two
 * products this base forks into is committed to naming its fields in English.
 *
 * It is here so that a person opening `/catalog/SchemaForm` — rule 8, the step
 * that has found more in this repo than any gate — sees a label whose language
 * is not the page's, and can tell at a glance whether it still reads correctly.
 *
 * **Neither browser gate can be the witness for this, and that was measured
 * before it was written down.** The screenshot half moves by the width of one
 * punctuation mark, which is what the picture half is worst at. The
 * computed-style half records thirteen columns and `direction` is not among
 * them — and adding it was refused on the same rule: the value would be the
 * page's own on nearly every one of the 48,292 committed lines, and a column
 * that can only repeat what its parent already said is the shape that was thrown
 * out 43% of the catalogue's elements for. The witness is
 * `tests/components/form-field-direction.test.tsx`, which asserts the
 * **resolved** direction in both locales — jsdom implements `:dir()` and the
 * first-strong algorithm, so this one needs no browser at all.
 */
sampleFieldMetadata.push({
  key: "note",
  type: "DEMO_TEXT",
  kind: "string",
  // The trailing full stop in the help is the whole point: that is the
  // character bidi reordering moves to the head of the line when the text
  // inherits a direction that is not its own.
  label: "توضیح کوتاه",
  help: "این متن را سرور نام‌گذاری کرده است.",
  required: false,
  config: { maxLength: 60 },
});

/** What a server rejection looks like once the adapter has flattened it. */
export const sampleFieldErrors = {
  slug: "That slug is already taken.",
  "address.city": "We do not deliver there yet.",
};

/** A partly-filled record, in the shape the server would return one. */
export const sampleFieldValues = {
  title: "A record",
  slug: "a-record",
  featured: true,
  address: { city: "Tehran" },
};

/**
 * One field's metadata per registered type, as a server would describe it.
 *
 * `label` and `help` are server text in the real thing, already localised —
 * which is why they are not translated here either. `config` carries the
 * per-type options, by the convention `src/components/fields/options.ts`
 * documents, because the spec declares nothing inside it.
 */
export const sampleTypeMetadata: Record<string, Record<string, unknown>> = {
  TEXT: { label: "Display name", help: "Shown wherever this record is listed." },
  TEXTAREA: { label: "Summary", config: { rows: 3, maxLength: 200 } },
  NUMBER: { label: "Quantity", config: { min: 0, max: 1000 } },
  BOOLEAN: { label: "Enabled" },
  DATE: { label: "Starts on" },
  SELECT: {
    label: "Region",
    config: {
      options: [
        { value: "n", label: "North" },
        { value: "s", label: "South" },
        { value: "e", label: "East" },
      ],
    },
  },
  MULTISELECT: {
    label: "Tags",
    config: {
      options: [
        { value: "alpha", label: "Alpha" },
        { value: "bravo", label: "Bravo" },
        { value: "charlie", label: "Charlie" },
      ],
    },
  },
  CHECKBOX: { label: "I agree to the terms" },
  RADIO: {
    label: "Delivery",
    config: {
      options: [
        { value: "std", label: "Standard" },
        { value: "exp", label: "Express" },
      ],
    },
  },
  EMAIL: { label: "Email" },
  PHONE: { label: "Phone" },
  URL: { label: "Website" },
  // The page engine's own kinds, as `fieldMetadata` builds them from a config.
  PAGE_LATIN: { label: "Key", help: "Latin letters, digits and dashes." },
  PAGE_CODE: { label: "Template", config: { rows: 4 } },
  PAGE_MONEY: { label: "Amount", config: { unit: "USD", min: 0 } },
  PAGE_DATETIME: { label: "Starts at" },
  PAGE_ROWS: {
    label: "Tiers",
    config: {
      rows: {
        columns: [
          { name: "name", header: "Name", kind: "text", ltr: true },
          { name: "from", header: "From", kind: "number", min: 0 },
          { name: "active", header: "Active", kind: "check" },
        ],
        newRow: { name: "", from: null, active: true },
        add: "Add a tier",
      },
    },
  },
};

/** A filled value per type, so the `filled` state shows something real. */
export const sampleTypeValues: Record<string, unknown> = {
  TEXT: "Ada Lovelace",
  TEXTAREA: "A short summary of this record, written by whoever created it.",
  NUMBER: 1234,
  BOOLEAN: true,
  DATE: "2026-03-21",
  SELECT: "s",
  MULTISELECT: ["alpha", "charlie"],
  CHECKBOX: true,
  RADIO: "exp",
  EMAIL: "ada@example.test",
  PHONE: "+989123456789",
  URL: "https://example.test/ada",
  PAGE_LATIN: "north-region",
  PAGE_CODE: "Hello {{name}}, your code is {{code}}.",
  PAGE_MONEY: 1250.5,
  PAGE_DATETIME: "2026-03-21T09:30:00Z",
  PAGE_ROWS: [
    { name: "retail", from: 1, active: true },
    { name: "wholesale", from: 50, active: false },
  ],
};

/**
 * A value long enough to make the control decide what to do with it.
 *
 * Declared per type rather than generated, because "too long" is not one
 * thing: a URL overflows on one unbreakable token, a multi-select overflows on
 * *count*, and a taxonomy overflows on the depth of a path. A single
 * `"A".repeat(200)` would have exercised one of the three and looked like it
 * covered all of them.
 *
 * The types absent here are absent on purpose: BOOLEAN, CHECKBOX and DATE hold
 * values that cannot grow, and `src/catalog/meta.ts` records that rather than
 * showing a cell identical to `filled`.
 */
export const sampleOverflowValues: Record<string, unknown> = {
  TEXT: "Ada Augusta Byron King, Countess of Lovelace, of Ockham Park in the county of Surrey",
  TEXTAREA:
    "A summary that kept going. " +
    "It was written by somebody pasting from another system, which is how a field meant for three lines ends up with two hundred words in it. ".repeat(
      5,
    ),
  NUMBER: 9007199254740991,
  SELECT: "long",
  MULTISELECT: ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel"],
  RADIO: "long",
  EMAIL: "ada.augusta.byron.king.countess.of.lovelace@a-very-long-subdomain.example.test",
  // One unbreakable token, which is how a URL actually breaks a layout.
  URL: "https://example.test/records/2026/analytical-engine/notes/g/translation-with-appended-notes?highlight=bernoulli",
  PHONE: "+98 912 345 6789 ext. 40988",
  PAGE_LATIN: "a-key-far-longer-than-its-box-with-no-space-anywhere-to-break-it-at-all",
  PAGE_CODE: "{{greeting}} ".repeat(40),
  PAGE_MONEY: 9007199254740991,
  // Rows overflow by count and by one long cell.
  PAGE_ROWS: [
    {
      name: "a-tier-name-far-longer-than-its-column-so-the-row-has-to-cope",
      from: 1,
      active: true,
    },
    { name: "second", from: 10, active: false },
    { name: "third", from: 100, active: true },
    { name: "fourth", from: 1000, active: true },
  ],
};

/**
 * The metadata an overflow cell needs on top of a value.
 *
 * A chooser does not overflow on its *value* — the value is an id. It
 * overflows on the option labels the server sent, and on how many were picked.
 * So these types get options rather than a longer string, and MULTISELECT
 * overflows by count where SELECT and RADIO overflow by length: three ways of
 * being too big, which is why a single `"A".repeat(200)` would have proved one
 * of them and looked like it proved all three.
 */
export const sampleOverflowMetadata: Record<string, Record<string, unknown>> = {
  SELECT: {
    options: [
      { value: "n", label: "North" },
      {
        value: "long",
        label: "North-western territories, excluding the coastal municipalities",
      },
      { value: "s", label: "South" },
    ],
  },
  MULTISELECT: {
    options: [
      { value: "alpha", label: "Alpha" },
      { value: "bravo", label: "Bravo" },
      { value: "charlie", label: "Charlie" },
      { value: "delta", label: "Delta" },
      { value: "echo", label: "Echo" },
      { value: "foxtrot", label: "Foxtrot" },
      { value: "golf", label: "Golf" },
      { value: "hotel", label: "Hotel" },
    ],
  },
  RADIO: {
    options: [
      { value: "std", label: "Standard" },
      {
        value: "long",
        label: "Express, delivered before noon on the next working day, signature required",
      },
    ],
  },
};

/** Metadata for the nine complex types, with the policies and resources they need. */
export const sampleComplexMetadata: Record<string, Record<string, unknown>> = {
  RICHTEXT: { label: "Body", help: "Bold, italic and lists. Everything else is stripped." },
  IMAGE: {
    label: "Cover image",
    config: {
      maxFiles: 1,
      maxBytes: 2 * 1024 * 1024,
      allowedKinds: ["IMAGE"],
      allowedExtensions: ["png", "jpg", "webp"],
    },
  },
  GALLERY: {
    label: "Gallery",
    config: { maxFiles: 4, maxBytes: 2 * 1024 * 1024, allowedKinds: ["IMAGE"] },
  },
  ALBUM: { label: "Album", config: { maxFiles: 8, allowedKinds: ["IMAGE", "VIDEO"] } },
  VIDEO: {
    label: "Video",
    config: { maxFiles: 1, kindMaxBytes: { VIDEO: 200 * 1024 * 1024 }, allowedKinds: ["VIDEO"] },
  },
  FILE: { label: "Attachment", config: { maxFiles: 1, maxBytes: 5 * 1024 * 1024 } },
  REFERENCE: {
    label: "Related record",
    config: { resource: "records", selectedLabels: { rec_0002: "Record 2" } },
  },
  TAXONOMY: { label: "Terms", config: { vocabulary: "topics" } },
  GROUP: { label: "Contacts" },
};

/** Assets as the media endpoints return them — with a proxied URL, never a bucket one. */
export const sampleAssets = [
  {
    id: "asset_1",
    kind: "IMAGE",
    mimeType: "image/png",
    sizeBytes: 148_320,
    originalName: "cover.png",
    url: "/images/grid-image/image-01.png",
    variants: { thumb: { url: "/images/grid-image/image-01.png", width: 80, height: 80 } },
  },
  {
    id: "asset_2",
    kind: "RAW",
    mimeType: "application/pdf",
    sizeBytes: 2_310_400,
    originalName: "specification.pdf",
    url: "/media/asset_2",
  },
];

/**
 * Files as `UploadList` rows: the two assets above, plus the two names a list
 * is wrong about first — one too long for its row and one in Persian, which
 * truncates from the other end.
 */
export const sampleUploadNames = {
  long: "quarterly-operations-review-with-every-appendix-final-v3.pdf",
  persian: "گزارش-فصل-سوم.xlsx",
  travelling: "export-2026-09.csv",
  refused: "screenshot.heic",
};

/**
 * Tags as somebody typed them. `mixed` puts a Latin word between Persian ones,
 * which is what each chip's own direction exists for; `many` is more than a
 * row holds, so the field wraps.
 */
export const sampleTagLists = {
  mixed: ["گزارش", "release", "۱۴۰۵"],
  many: ["گزارش", "release", "۱۴۰۵", "فصل-سوم", "billing", "archive", "بازبینی", "draft", "Q3"],
};

/** A vocabulary with real nesting, which is why TAXONOMY is a tree and not a select. */
export const sampleTaxonomy = [
  {
    id: "t1",
    label: "Announcements",
    children: [
      { id: "t1a", label: "Releases" },
      { id: "t1b", label: "Incidents" },
    ],
  },
  {
    id: "t2",
    label: "Guides",
    children: [{ id: "t2a", label: "Getting started" }],
  },
  { id: "t3", label: "Archive" },
];

/** A value that shows the sanitiser doing its job, hostile bits included. */
export const sampleRichText =
  '<p>A <strong>short</strong> paragraph with a <a href="https://example.test">link</a>.</p>' +
  "<ul><li>One</li><li>Two</li></ul>" +
  '<p onclick="alert(1)">An onclick that will not survive.</p>' +
  "<script>alert(1)</script>" +
  '<a href="javascript:alert(1)">A link that will lose its href.</a>';

/** What the catalogue's stand-in upload server says when it refuses a file. */
export const sampleUploadRefusal = "The server refused this file.";

/** A record's tabs, its trail and its facts — the anatomy every detail page shares. */
export const sampleDetail = {
  title: "Record 1",
  subtitle: "rec_0001 · created 12 January",
  breadcrumb: [
    { label: "Home", href: "/" },
    { label: "Records", href: "/records?page=2&sort=-amount" },
    { label: "Record 1" },
  ],
  tabs: [
    { id: "overview", label: "Overview" },
    { id: "activity", label: "Activity", badge: 12 },
    { id: "files", label: "Files" },
  ],
  manyTabs: [
    { id: "overview", label: "Overview" },
    { id: "activity", label: "Activity" },
    { id: "files", label: "Files" },
    { id: "permissions", label: "Permissions" },
    { id: "integrations", label: "Integrations" },
    { id: "history", label: "History" },
    { id: "billing", label: "Billing" },
    { id: "settings", label: "Settings" },
  ],
  longTitle:
    "A record whose name somebody typed in full and then kept going, because the field allowed it",
};

/** A filter set, declared the way a screen declares one. */
export const sampleFilters = [
  {
    key: "status",
    kind: "select",
    label: "Status",
    options: [
      { value: "active", label: "Active", count: 128 },
      { value: "pending", label: "Pending", count: 14 },
      { value: "archived", label: "Archived", count: 902 },
    ],
  },
  {
    key: "region",
    kind: "multiselect",
    label: "Region",
    options: [
      { value: "n", label: "North" },
      { value: "s", label: "South" },
      { value: "e", label: "East" },
    ],
  },
  { key: "createdAt", kind: "date-range", label: "Created" },
  { key: "featured", kind: "boolean", label: "Featured" },
];

/**
 * The same filters plus eight more, which is what makes a mobile sheet scroll.
 *
 * No second `date-range` among them, which is not tidiness: `ListQuery` carries
 * one `range`, so two date filters would write to the same field and mirror
 * each other on screen. The declaration allows it; the query shape does not.
 *
 * Twelve rather than a round ten because the number has to beat the panel
 * rather than look generous. Measured at 375x812 on `/catalog/FilterBar`: the
 * panel caps at 90dvh and comes out 690px, of which the header and the footer
 * take 249 — so the body is 441px and twelve controls are 650. The four in
 * `sampleFilters` are 236, which fits, and a cell named `long` that has not
 * overflowed is that defect exactly.
 *
 * The eight are ordinary panel questions and nothing either product owns —
 * `panel-foundation` scopes the rule to code, and a fixture is code.
 */
export const sampleLongFilters = [
  ...sampleFilters,
  { key: "owner", kind: "select", label: "Owner", options: sampleOptions.slice(0, 3) },
  { key: "priority", kind: "select", label: "Priority", options: sampleOptions.slice(0, 2) },
  { key: "source", kind: "select", label: "Source", options: sampleOptions.slice(0, 3) },
  { key: "language", kind: "select", label: "Language", options: sampleOptions.slice(0, 2) },
  { key: "visibility", kind: "boolean", label: "Visibility" },
  { key: "archived", kind: "boolean", label: "Archived" },
  { key: "flagged", kind: "boolean", label: "Flagged" },
  { key: "pinned", kind: "boolean", label: "Pinned" },
];

/** Saved views as `/admin/saved-views/` returns them, `mine` and all. */
export const sampleSavedViews = [
  {
    id: "view_1",
    resource: "records",
    name: "Needs review",
    state: { search: "north", filters: { status: "pending" }, pageSize: 25 },
    scope: "PRIVATE",
    isDefault: true,
    mine: true,
  },
  {
    id: "view_2",
    resource: "records",
    name: "Everything archived",
    state: {
      filters: { status: "archived" },
      sort: [{ field: "name", dir: "desc" }],
      pageSize: 50,
    },
    scope: "ROLE",
    isDefault: false,
    mine: true,
  },
  {
    // Somebody else's. `mine: false` is what hides Edit — the server says so
    // per view rather than the client inferring it from an identity.
    id: "view_3",
    resource: "records",
    name: "Team backlog",
    state: { filters: { status: "active" }, pageSize: 25 },
    scope: "ALL",
    isDefault: false,
    mine: false,
  },
];

/** Three windows, of the kind the driving case opens side by side. */
export const sampleWindows = [
  { id: "logs-a", title: "Logs · node-1" },
  { id: "logs-b", title: "Logs · node-2" },
  { id: "metrics", title: "Metrics" },
];

/** Lines a stand-in stream emits, so a log view has something to tail. */
export const sampleLogLines = [
  "INFO  starting worker pool size=4",
  "INFO  connected to queue attempt=1",
  "DEBUG lease acquired holder=worker-2 ttl=30s",
  "WARN  slow handler duration=1.8s threshold=1.0s",
  "ERROR handler failed id=7f3a code=TIMEOUT",
  "INFO  retrying id=7f3a in=500ms",
  "INFO  handler ok id=7f3a duration=120ms",
];

/**
 * The tile an operator has renamed and recoloured: the first of
 * `sampleWidgets`, and named because the settings dialog's cell opens on it.
 */
export const sampleRenamedWidget = {
  key: "open-cases",
  // The server's resolved text, and the operator's rename kept beside it
  // rather than over it. The card reads the override; the layout sends
  // the override; neither of them ever writes this value back as one.
  title: "Open cases",
  // Both halves of the override, so the tile shows a rename *and* an accent
  // and the settings dialog opens with the box filled and a swatch ticked.
  // The accent is a key rather than a hex on purpose — that is the operator's
  // half, and it resolves through a token so it follows the theme.
  override: { title: "My open cases", color: "accent-3" },
  size: "S",
  category: "work",
  kind: "stat",
  error: false,
  // A comparison: the arrow carries the direction and the colour stays
  // neutral, because nothing here knows whether up is good for this metric.
  data: { value: 128, caption: "across every queue", delta: -12, deltaLabel: "vs previous 30d" },
  cachedAt: "2026-08-31T09:00:00.000Z",
  stale: true,
};

/** Widgets as `GET /admin/dashboard/` resolves them — one of them failed. */
export const sampleWidgets = [
  sampleRenamedWidget,
  {
    key: "closed-today",
    title: "Closed today",
    size: "S",
    category: "work",
    kind: "stat",
    error: false,
    // Zero is a measurement, not an absence — the distinction the card makes.
    // The other job the same field does: `new` is a count, not a comparison.
    // `+2 new` would claim two *more* than last month; the number is two.
    data: { value: 0, caption: "so far", delta: 2, deltaLabel: "new" },
    cachedAt: "2026-08-31T10:30:00.000Z",
    stale: false,
  },
  {
    key: "by-region",
    title: "By region",
    // An operator's tile colour, drawn as an accent on the inline-start edge.
    // Present on a fixture deliberately: a colour nothing renders is a feature
    // no gate can see, which is the defect `kind-parity.test.tsx` was written
    // about one field over.
    //
    // design-system-escape: this is a *server payload*, not a style. The whole
    // point of the field is that an operator picked a colour the base cannot
    // know; a token here would be the base choosing it for them and the fixture
    // would stop standing for the thing it stands for.
    color: "#3366ff",
    size: "M",
    category: "work",
    kind: "list",
    error: false,
    data: {
      items: [
        { label: "North", value: 48 },
        { label: "South", value: 31 },
        // No value for this row, which must not look the same as a blank one.
        { label: "East", value: null },
      ],
    },
    cachedAt: "2026-08-31T10:30:00.000Z",
    stale: false,
  },
  {
    key: "nothing-yet",
    title: "Escalations",
    size: "S",
    category: "work",
    kind: "list",
    error: false,
    data: { items: [] },
    cachedAt: "2026-08-31T10:30:00.000Z",
    stale: false,
  },
  {
    // A payload that arrived and does not match the shape its kind promises:
    // `value` is a string. Distinct from `error` — the resolver succeeded and
    // sent something nobody can draw — and distinct from empty, which is a
    // claim about a *working* resolution. Without the kind's own check the
    // renderer falls back to 0 and draws a confident, invented figure.
    key: "queue-depth",
    title: "Queue depth",
    size: "S",
    category: "system",
    kind: "stat",
    error: false,
    data: { value: "many" },
    cachedAt: "2026-08-31T10:30:00.000Z",
    stale: false,
  },
  {
    // `error` arrives inside a successful response: the resolver failed for
    // this tile alone and the dashboard is unaffected.
    key: "upstream",
    title: "Upstream latency",
    size: "M",
    category: "system",
    kind: "stat",
    error: true,
    data: null,
    cachedAt: "2026-08-31T10:29:00.000Z",
    stale: true,
  },
];

/**
 * A series pair for the chart entries.
 *
 * Two series rather than one, because a single line hides the two things that
 * are easy to get wrong — that the second colour is a *token* rather than a
 * shade of the first, and that a legend appears at all.
 */
export const sampleRequestSeries = {
  name: "Requests",
  data: [1240, 1580, 1390, 2010, 1870, 2340, 2180],
};
export const sampleErrorSeries = { name: "Errors", data: [42, 61, 38, 74, 55, 91, 68] };

/** Already formatted for an axis: the chart never formats a category itself. */
export const sampleCategories = ["W1", "W2", "W3", "W4", "W5", "W6", "W7"];

/**
 * A change to a long run of prose, by name because `DiffViewer`'s `text` kind
 * draws its values on their own; the second audit event below carries it.
 */
export const sampleTextChange = {
  field: "description",
  label: "Description",
  before:
    "A dependable everyday item that has been part of the range since the first season, and is restocked twice a year.",
  after:
    "A dependable everyday item that has been part of the collection since the first season, and is restocked three times a year.",
  recorded: true,
  truncated: true,
};

/**
 * Audit events in the two shapes the two products send.
 *
 * The point of the pair is that neither reaches the component in its own
 * shape: one is a change record with values per field, the other an audit-log
 * row with no values at all, and the timeline renders both without knowing
 * which answered.
 */
export const sampleAuditEvents = [
  {
    id: "e1",
    at: "2026-08-31T09:12:00.000Z",
    action: "UPDATE",
    actor: { id: "u1", name: "Ada Lovelace", deleted: false },
    actorKind: "admin" as const,
    impersonator: null,
    reason: "Corrected after the supplier confirmed the new figure.",
    changes: [
      {
        field: "status",
        label: "Status",
        before: "draft",
        after: "published",
        recorded: true,
        truncated: false,
      },
      {
        field: "settings",
        label: "Settings",
        before: '{"visible":false,"weight":10}',
        after: '{"visible":true,"weight":10,"pinned":true}',
        recorded: true,
        truncated: false,
      },
    ],
  },
  {
    id: "e2",
    at: "2026-08-30T16:40:00.000Z",
    action: "UPDATE",
    // Somebody acting as somebody else. Both names, or the trail attributes to
    // the wrong person.
    actor: { id: "u2", name: "Grace Hopper", deleted: false },
    actorKind: "impersonated" as const,
    impersonator: { id: "u3", name: "Support", deleted: false },
    changes: [sampleTextChange],
  },
  {
    id: "e3",
    at: "2026-08-29T08:05:00.000Z",
    action: "UPDATE",
    // The account is gone; the wording for that comes from the panel.
    actor: { id: "u4", name: "u4", deleted: true },
    actorKind: "admin" as const,
    impersonator: null,
    changes: [
      {
        field: "price",
        label: "Price",
        before: null,
        after: null,
        // Changed, and the values were not kept. Not an empty-to-empty diff.
        recorded: false,
        truncated: false,
      },
    ],
  },
  {
    id: "e4",
    at: "2026-08-28T11:00:00.000Z",
    // An audit-log row: it says who did what and carries no values, so it
    // renders as a line with no diff under it.
    action: "product.exported",
    actor: null,
    actorKind: "system" as const,
    impersonator: null,
    changes: [],
  },
];

/** A shallow tree, and the seed for a deep one. */
export const sampleTree = [
  {
    id: "catalogue",
    label: "Catalogue",
    children: [
      { id: "apparel", label: "Apparel", children: [{ id: "coats", label: "Coats" }] },
      { id: "homeware", label: "Homeware" },
    ],
  },
  { id: "journal", label: "Journal" },
  // A node the caller will not let anything move into or out of.
  { id: "system", label: "System", locked: true },
];

/** Branches read on opening: on their way, read and empty, failed, and read at last. */
export const sampleLateTree: Record<"waiting" | "failed" | "read", TreeNode[]> = {
  waiting: [
    { id: "catalogue", label: "Catalogue", lazy: true },
    { id: "apparel", label: "Apparel", lazy: true, children: [] },
  ],
  failed: [
    { id: "catalogue", label: "Catalogue", lazy: true, failed: "The server did not answer." },
  ],
  read: [
    {
      id: "catalogue",
      label: "Catalogue",
      lazy: true,
      children: [{ id: "homeware", label: "Homeware" }],
    },
  ],
};

/**
 * The permission catalogue in Quarkino's three-level shape.
 *
 * An entry that only ever showed this one would never exercise the
 * one-column grid.
 */
export const samplePermissionCatalog = {
  groups: [
    {
      key: "content",
      label: "Content",
      resources: [
        {
          key: "entries",
          label: "Entries",
          developerOnly: false,
          actions: [
            { key: "read", label: "Read", permission: "content:read" },
            { key: "manage", label: "Manage", permission: "content:manage" },
          ],
        },
        {
          key: "media",
          label: "Media",
          developerOnly: false,
          actions: [
            { key: "read", label: "Read", permission: "media:read" },
            { key: "manage", label: "Manage", permission: "media:manage" },
          ],
        },
      ],
    },
    {
      key: "people",
      label: "People",
      resources: [
        {
          key: "users",
          label: "Users",
          developerOnly: false,
          actions: [
            { key: "read", label: "Read", permission: "users:read" },
            { key: "manage", label: "Manage", permission: "users:manage" },
          ],
        },
        {
          key: "webhooks",
          label: "Webhooks",
          developerOnly: true,
          actions: [{ key: "manage", label: "Manage", permission: "webhooks:manage" }],
        },
      ],
    },
  ],
};

/** Roles as data. The base defines no taxonomy; these come from a server. */
export const sampleRoles = [
  {
    id: "r1",
    name: "Editor",
    capabilities: ["content:read", "content:manage", "media:read"],
    userCount: 12,
  },
  { id: "r2", name: "Support", capabilities: ["users:read"], userCount: 4 },
  // A role the product defines: not editable, and shown as such rather than as
  // checkboxes the server will refuse.
  {
    id: "r3",
    name: "Owner",
    capabilities: [
      "content:read",
      "content:manage",
      "media:read",
      "media:manage",
      "users:read",
      "users:manage",
      "webhooks:manage",
    ],
    isSystem: true,
    userCount: 1,
  },
];

/**
 * Records a reference picker points at.
 *
 * `description`, `badge` and `href` are the three things that make a chosen
 * value a record rather than a string, and an entry without them would show
 * nothing the raw combobox does not already show.
 */
export const sampleReferences = [
  {
    value: "p1",
    label: "Winter coat",
    description: "SKU 44-1120",
    badge: "Draft",
    href: "/profile",
  },
  { value: "p2", label: "Wool scarf", description: "SKU 44-1121", href: "/profile" },
];

/**
 * A capability catalogue at the size a real one reaches.
 *
 * 40 groups × 3 resources × 2 actions = 240 rows, which is what an interaction
 * budget has to be measured against — an entry that only ever showed four rows
 * would never find the cost of the grid.
 */
export function buildLargePermissionCatalog() {
  return {
    groups: Array.from({ length: 40 }, (_, g) => ({
      key: `g${g}`,
      label: `Group ${g + 1}`,
      resources: Array.from({ length: 3 }, (_, r) => ({
        key: `r${g}-${r}`,
        label: `Resource ${r + 1}`,
        actions: [
          { key: "read", label: "Read", permission: `g${g}r${r}:read` },
          { key: "manage", label: "Manage", permission: `g${g}r${r}:manage` },
        ],
      })),
    })),
  };
}

/** 12 × 12 × 3, so both the collapsed path and the deep path are exercised. */
export function buildDeepTree() {
  return Array.from({ length: 12 }, (_, a) => ({
    id: `n${a}`,
    label: `Node ${a + 1}`,
    children: Array.from({ length: 12 }, (_, b) => ({
      id: `n${a}-${b}`,
      label: `Child ${b + 1}`,
      children: Array.from({ length: 3 }, (_, c) => ({
        id: `n${a}-${b}-${c}`,
        label: `Leaf ${c + 1}`,
      })),
    })),
  }));
}

/**
 * A document for the editor, in the two sizes its states need.
 *
 * Here rather than in `render.tsx` because this is sample *content* and the
 * hardcoded-strings scanner is right to refuse it anywhere else — a fixture
 * file is the one place prose is not copy.
 *
 * The overflow version is deliberately a table with a cell wider than the
 * column it is in, plus a long paragraph: those are the two ways an editor's
 * layout gives, and they give differently.
 */
export const sampleEditorDocument =
  "<h2>The Analytical Engine</h2>" +
  "<p>It <strong>weaves algebraic patterns</strong> as the Jacquard loom weaves " +
  "flowers and leaves.</p>" +
  "<ul><li>Bernoulli numbers</li><li>Operation cards</li></ul>";

export const sampleEditorOverflow =
  sampleEditorDocument +
  "<table><tbody>" +
  "<tr><th>Column</th><th>Meaning</th></tr>" +
  "<tr><td>A very long cell that keeps going well past the width the table was given</td>" +
  "<td>Which is what a table has to survive</td></tr>" +
  "</tbody></table>" +
  `<p>${"A paragraph long enough to test how the surface wraps it. ".repeat(12)}</p>`;

/**
 * Three readings of one thing's current state.
 *
 * Labels and values are both sample data rather than UI copy, and that is the
 * component's contract rather than a shortcut: `StatusReadout` owns no words at
 * all, the same way `StatusChip` does not own the word beside its glyph. What a
 * row says arrives already translated and already formatted — `src/lib/format.ts`
 * owns the second half of that — because only the caller knows whether a
 * duration belongs in milliseconds or in a sentence.
 */
export const sampleReadout: StatusReadoutItem[] = [
  { key: "state", label: "State", value: "Operational", tone: "success" },
  { key: "latency", label: "Latency", value: "24 ms" },
  { key: "checked", label: "Checked", value: "2 min ago" },
];

/**
 * The same three, wearing the longest text a caller could hand them.
 *
 * The `long` state exists to prove the panel keeps its width and wraps, rather
 * than growing until it leaves the viewport — and the height it settles at is
 * measured, so a wrapped label has to move the panel rather than be clipped by
 * it.
 */
export const sampleReadoutLong: StatusReadoutItem[] = [
  {
    key: "state",
    label: "Current operating state as last reported",
    value: "Degraded, recovering",
    tone: "warning",
  },
  { key: "latency", label: "Round-trip latency, ninety-fifth percentile", value: "1,284 ms" },
  { key: "checked", label: "Checked", value: "2 min ago" },
];

/**
 * A strip's worth of resolved figures.
 *
 * Payloads, deliberately: `analytics` says the panel reports rather than
 * computes, so what the catalogue hands `SummaryStrip` is what a server would
 * have sent. Two of the four carry a `share`, so the matrix shows a card with
 * a meter beside a card without one — which is the whole point of the rule
 * that a bar needs a denominator.
 */
export const sampleSummaryFigures: SummaryFigure[] = [
  {
    key: "overdue",
    label: "Overdue",
    value: 12400,
    currency: "USD",
    tone: "danger",
    share: { of: 98000, label: "outstanding" },
  },
  { key: "awaiting", label: "Awaiting review", value: 34, tone: "warning" },
  {
    key: "settled",
    label: "Settled this month",
    value: 85600,
    currency: "USD",
    tone: "success",
    caption: "Rolling 30 days, to yesterday",
  },
  { key: "time-to-settle", label: "Average time to settle", value: 6.4, unit: "day" },
];

/** Two figures, for the state that asks what a strip does when it is barely one. */
export const sampleSummaryFiguresMinimal: SummaryFigure[] = [
  { key: "open", label: "Open", value: 128, tone: "info" },
  { key: "closed-today", label: "Closed today", value: 19, tone: "success" },
];

/**
 * Seven, which is the ceiling `analytics` implies and the number the entry
 * says is already too many.
 *
 * It carries the two things a long strip is where you find: a label with no
 * break opportunity in it, and a figure the server did not resolve — `value:
 * null`, which is neither a zero nor a failure and must not read as either.
 */
export const sampleSummaryFiguresLong: SummaryFigure[] = [
  ...sampleSummaryFigures,
  {
    key: "identifier",
    label: `Records under ${sampleIdentifier}`,
    value: 4820,
    tone: "neutral",
    share: { of: 12000, label: "records in the current scope" },
  },
  { key: "storage", label: "Attachments held", value: 4_294_967_296, unit: "bytes" },
  { key: "unresolved", label: "Median first response", value: null, unit: "hour" },
];

/**
 * The scopes a page of records is read in.
 *
 * Three things are deliberate. **Two counts are absent** — a scope neither
 * backend can tally is the common case, and the strip has to look right with a
 * count on some tabs and none on others. **One count is a genuine zero**, so
 * the state that shows it can be told from the ones that show nothing. And the
 * last is `origin: "query"`, which is the scope the old panel drew identically
 * to the other three.
 */
export const sampleListScopes: ListScope[] = [
  { id: "all", label: "All", count: 248 },
  { id: "review", label: "Awaiting review", count: 12 },
  { id: "archived", label: "Archived" },
  { id: "trash", label: "Trash", count: 0 },
];

/** One scope with nothing to compare it against, for the barest strip. */
export const sampleListScopesMinimal: ListScope[] = [{ id: "all", label: "All", count: 248 }];

/**
 * Deliberately out of order — the query-borne scope is declared **second** and
 * must render last, which is what `orderScopes` is for and the only way a cell
 * can show it happening.
 */
export const sampleListScopesQuery: ListScope[] = [
  { id: "all", label: "All", count: 248 },
  { id: "search", label: "Search results", count: 3, origin: "query" },
  { id: "review", label: "Awaiting review", count: 12 },
  { id: "archived", label: "Archived" },
  { id: "trash", label: "Trash", count: 0 },
];

/**
 * Nine, with a five-figure count and a label nobody would shorten.
 *
 * A tab list that does not fit scrolls itself rather than pushing the page
 * sideways, and the 296px catalogue cell is where that is provable.
 */
export const sampleListScopesLong: ListScope[] = [
  { id: "all", label: "All records, including the ones nobody has looked at", count: 124_800 },
  { id: "review", label: "Awaiting review", count: 12 },
  { id: "scheduled", label: "Scheduled", count: 4 },
  { id: "held", label: "Held for verification", count: 37 },
  { id: "archived", label: "Archived" },
  { id: "trash", label: "Trash", count: 0 },
  { id: "search", label: `Matching ${sampleIdentifier}`, count: 3, origin: "query" },
];

export const sampleList = {
  title: "Records",
  longTitle:
    "Records held for verification, and everything that has been through the review queue since",
  description: "Everything received across all channels, newest first.",
  longDescription:
    "Everything received across all channels, newest first. A record stays here until somebody either publishes it or sends it back, and nothing leaves this list on its own.",
  meta: "248 records \u2022 12 awaiting review",
  breadcrumb: [
    { key: "home", label: "Home", href: "/" },
    { key: "records", label: "Records" },
  ],
};

/**
 * Four settings schemas, one per state of the `WidgetSettings` entry.
 *
 * Sample **server payloads**, which is why they live here: `configSchema` and
 * the `title` inside it are the widget's own words, already localised by
 * whoever declared the widget, exactly like `DashboardWidget.title`. The
 * `invalid` one is the schema the component exists for — a keyword outside the
 * grammar, refused by name rather than rendered in part.
 */
export const widgetConfigSchemas: Record<string, unknown> = {
  default: {
    type: "object",
    properties: {
      role: { type: "string", enum: ["ADMIN", "EDITOR"], default: "ADMIN", title: "Role" },
      limit: { type: "integer", minimum: 1, maximum: 50, default: 10, title: "Rows" },
      compact: { type: "boolean", default: false, title: "Compact" },
    },
  },
  invalid: {
    type: "object",
    properties: {
      role: { type: "string" },
      window: { type: "string", pattern: "^[a-z]+$" },
    },
  },
  empty: { type: "object", properties: {} },
  error: {
    type: "object",
    properties: { limit: { type: "integer", minimum: 1, title: "Rows" } },
  },
};

/** The one field error the `error` state shows, under the control that caused it. */
export const widgetConfigError = { limit: "Must be at least 1." };

/**
 * What `GET /admin/dashboard/widgets` offers, in the order it sent them.
 *
 * Two categories, and the second one's first member arrives *after* a member of
 * the first — which is the point: grouping preserves arrival order rather than
 * sorting, and a fixture that arrived pre-sorted could not tell the two apart.
 * `capability` is null throughout because the server has already filtered; a
 * widget this operator may not have would simply not be here.
 */
export const sampleWidgetCatalogue = [
  {
    key: "open-cases",
    title: "Open cases",
    description: "How many are waiting, across every queue.",
    category: "work",
    kind: "stat",
    capability: null,
    sizes: ["S", "M"],
    defaultSize: "S",
    configurable: true,
  },
  {
    key: "upstream",
    title: "Upstream latency",
    description: "The slowest dependency, sampled.",
    category: "system",
    kind: "stat",
    capability: null,
    sizes: ["M", "L"],
    defaultSize: "M",
    configurable: false,
  },
  {
    key: "by-region",
    title: "By region",
    description: "The same total, split.",
    category: "work",
    kind: "list",
    capability: null,
    sizes: ["M", "L", "XL"],
    defaultSize: "M",
    configurable: true,
  },
] as const;

/**
 * Values for the `FactList` cell, and each one is chosen for what it does to
 * the bidirectional algorithm rather than for what it says.
 *
 * A phone opening with `+`, a place ending in `.` and a bare identifier are
 * the three shapes that render backwards in an RTL line when nothing sets a
 * direction on the value — which is the defect the component was built for, so
 * they are the fixtures that keep it proved.
 */
export const sampleFacts = {
  phone: "+98 21 0000 0000",
  city: "Phoenix, Arizona, United States.",
  cityLong: "Phoenix, Maricopa County, Arizona, United States of America.",
  email: "ada@example.com",
  reference: "AS4568384",
  referenceLong: "AS4568384-QX-0000000000000000-ERT2489",
  /** One token, no hyphen and no space: nothing in it is a wrap opportunity. */
  referenceUnbroken: "AS4568384QX0000000000000000ERT2489LN99320148",
  bio: "Team Manager",
  joined: "2026-01-14",
} as const;

/**
 * Three workspaces. Colourless names, like the fixture backend's: a
 * workspace is whatever container a fork's product has, and this file must not
 * say which.
 */
export const sampleWorkspaces = [
  { id: "ws-north", name: "North" },
  { id: "ws-south", name: "South" },
  { id: "ws-east", name: "East" },
] as const;

/** Names long enough to truncate, in both scripts, and more than a menu shows at once. */
export const sampleLongWorkspaces = [
  { id: "long-1", name: "A workspace with a name long enough to need truncating" },
  { id: "long-2", name: "فضای کاری با نامی بلند که باید کوتاه شود" },
  ...Array.from({ length: 14 }, (_, i) => ({ id: `extra-${i}`, name: `Workspace ${i + 3}` })),
];

/**
 * Secrets for the secret controls, plainly fake: a catalogue page and a
 * visual baseline are places a real one must never be, and these say so in
 * their own text.
 */
export const sampleSecret = "demo_4Qx9-not-a-real-secret-7Lm2";
/** The shape of a private key: long, unbroken, and needing to wrap rather than overflow. */
export const sampleLongSecret = `demo_${"not-a-real-secret-".repeat(8)}end`;

/**
 * A worklist for `DecisionQueue`. Neutral on purpose: the real
 * queues are, for example, an access grant, a post and a profile, and a fixture
 * naming any of them would be one product's vocabulary in both forks.
 */
export const sampleDecisionItems = [
  {
    id: "request-1041",
    title: "Request 1041 from Maryam Rostami",
    summary: "Asks for write access to the shared reports for the quarter-end review.",
  },
  {
    id: "request-1042",
    title: "درخواست ۱۰۴۲ از آرمان کریمی",
    summary: "Asks for the published page to be taken down until the figures are checked.",
  },
  {
    id: "request-1043",
    title: "Request 1043 from Sara Ahmadi",
    summary: "Asks for a second reviewer to be added to every change in this area.",
  },
];

/** The same worklist with a decision on every item: what a finished queue reads as. */
export const sampleDecidedItems = sampleDecisionItems.map((item, index) => ({
  ...item,
  decided: index === 1 ? ("reject" as const) : ("approve" as const),
}));

/** The server's words for the one decision the live cell refuses, the first time it is sent. */
export const sampleDecisionRefusal =
  "This request changed after it was listed. Open it again before deciding.";

/**
 * Routing for `RoutingGrid`: things that happen, and places they go.
 * Named for what any panel has — records, sign-ins, scheduled work — and never
 * a channel type, because which kinds of channel exist is each product's.
 */
export const sampleRouteRows = [
  { id: "record-created", label: "A record is created" },
  {
    id: "record-deleted",
    label: "A record is deleted",
    description: "Includes deletions made in bulk.",
  },
  { id: "sign-in-new-device", label: "ورود از دستگاهی تازه" },
  { id: "scheduled-work-failed", label: "Scheduled work fails" },
];

export const sampleRouteColumns = [
  { id: "operations-mailbox", label: "Operations mailbox" },
  { id: "team-room", label: "Team room" },
  { id: "audit-endpoint", label: "Audit endpoint" },
];

export const sampleRoutes = [
  { row: "record-created", column: "audit-endpoint" },
  { row: "record-deleted", column: "operations-mailbox" },
  { row: "record-deleted", column: "audit-endpoint" },
  { row: "sign-in-new-device", column: "operations-mailbox" },
  { row: "scheduled-work-failed", column: "team-room" },
];

/** The server's words for the one route the live cell refuses, the first time it is saved. */
export const sampleRouteRefusal = "This destination is paused. Resume it before routing to it.";

/** What a check answers, for `VerdictAction`. */
export const sampleVerdictDetail = "Connected in 142 ms.";
export const sampleVerdictReason = "The server refused the credentials: 535 authentication failed.";
export const sampleLongVerdictReason =
  "The connection was opened and closed before the greeting: the receiving server answered with a certificate for a different host name, so nothing was sent and nothing was stored. Check the host name, or ask whoever runs the receiving server which name its certificate is issued for.";

/** What a server might declare of a connection's settings. Names only: no words come with them. */
export const sampleDescribedFields: DescribedField[] = [
  { name: "endpoint", kind: "text", type: "string", required: true },
  { name: "port", kind: "number", type: "number", required: true, min: 1, max: 65535 },
  { name: "access_key", kind: "secret", type: "string", required: true, secret: true },
  {
    name: "region_code",
    kind: "text",
    type: "string",
    pattern: "^[A-Z]{2}$",
    patternMessageKey: "sample.region_code",
  },
  { name: "tier", kind: "select", type: "string", options: ["basic", "priority"] },
  { name: "sandbox", kind: "boolean", type: "boolean" },
  { name: "status_page", kind: "url", type: "string" },
  { name: "signing_key", kind: "secret", type: "string", secret: true, multiline: true },
  { name: "callback_url", kind: "text", type: "string", systemOwned: true },
];

export const sampleDescribedValues = {
  endpoint: "api.example.test",
  port: 443,
  region_code: "EU",
  tier: "basic",
};
