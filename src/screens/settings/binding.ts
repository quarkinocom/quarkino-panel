import { listSettings } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormDialogBinding, ListBinding, PageBinding, Reading } from "@/lib/pages/binding";

import { shown, type Group, type Setting } from "./settings";
import { SettingsPage, SettingsSubtitle } from "./SettingsPage";

type SettingType = Setting["type"];

const typeName = (type: SettingType, { words }: Reading) => words(`type.${type}`);

const keys: ListBinding<Setting> = {
  kind: "list",
  operation: listSettings,
  rowId: (setting) => setting.key,
  rowName: (setting) => setting.key,
  counts: [{ words: "count-total" }],
  filters: {
    group: {
      key: "group",
      choices: {
        operation: listSettings,
        pick: ({ groups }: Answer<"listSettings">) => groups,
        choice: ({ key, label }: Group) => ({ value: key, label }),
      },
    },
  },
  columns: {
    key: { value: (setting) => setting.key, sort: "key" },
    label: { value: (setting) => setting.label },
    type: {
      value: (setting, reading) => ({ label: typeName(setting.type, reading), tone: "neutral" }),
    },
    val: { value: (setting, reading) => shown(setting, setting.value, reading) },
    pub: { value: (setting) => setting.isPublic },
    ov: {
      value: (setting, { words }) =>
        setting.overridden
          ? { label: words("overridden-chip"), tone: "info" }
          : setting.overridable
            ? { label: words("overridable"), tone: "neutral" }
            : null,
    },
  },
};

/** The properties of a setting. Its value has a page of its own. */
const setting: FormDialogBinding<Setting> = {
  kind: "form",
  fields: {
    label: { name: "label", rules: { maxLength: 120 } },
    group: { name: "group", errors: ["settings.key_belongs_to_its_group"] },
    order: { name: "sortOrder" },
    public: {
      name: "isPublic",
      errors: [
        "settings.this_setting_is_not_on_the_public",
        "settings.this_setting_holds_a_secret",
      ],
    },
  },
  initial: ({ label, group, sortOrder, isPublic }) => ({ label, group, sortOrder, isPublic }),
  request: ({ label, sortOrder, isPublic }, _page, { key, label: was, version }) => ({
    params: { key },
    body: {
      // The code's own word stays the code's, in every language, until somebody
      // writes another.
      ...(String(label).trim() !== was && { label: String(label).trim() }),
      isPublic: isPublic === true,
      version,
      ...(typeof sortOrder === "number" && { sortOrder }),
    } satisfies Body<"updateSetting">,
  }),
};

/** What can be defined with a key and a line of text: a choice needs its choices, and an image Media. */
const DEFINABLE: readonly SettingType[] = [
  "TEXT",
  "TEXTAREA",
  "NUMBER",
  "BOOLEAN",
  "URL",
  "EMAIL",
  "PHONE",
];

/** The value the type wants. What does not read as one goes as it is, for the server to refuse. */
function valueOf(type: unknown, text: string): unknown {
  if (type === "NUMBER" && Number.isFinite(Number(text))) return Number(text);
  if (type === "BOOLEAN" && (text === "true" || text === "false")) return text === "true";
  return text;
}

const NAME = "^[a-z][a-z0-9_]*$";

const define: FormDialogBinding<undefined> = {
  kind: "form",
  fields: {
    key: {
      name: "key",
      rules: { pattern: NAME },
      errors: ["settings.a_setting_with_that_key_already"],
    },
    label: { name: "label", rules: { maxLength: 120 } },
    group: { name: "group", rules: { pattern: NAME } },
    type: {
      name: "type",
      options: (reading) =>
        DEFINABLE.map((type) => ({ value: type, label: typeName(type, reading) })),
    },
    value: { name: "value", errors: ["settings.value_out_of_bounds"] },
    public: {
      name: "isPublic",
      errors: [
        "settings.this_setting_is_not_on_the_public",
        "settings.this_setting_holds_a_secret",
      ],
    },
  },
  initial: () => ({ type: "TEXT", isPublic: false }),
  request: ({ key, label, group, type, value, isPublic }) => {
    const text = String(value ?? "").trim();
    return {
      body: {
        key: String(key),
        label: String(label).trim(),
        group: String(group),
        type: type as SettingType,
        isPublic: isPublic === true,
        ...(text && { value: valueOf(type, text) }),
      } satisfies Body<"createSetting">,
    };
  },
};

export const binding: PageBinding = {
  views: { page: { kind: "custom", Component: SettingsPage, Subtitle: SettingsSubtitle }, keys },
  actions: {
    "assistant-s-model-vendors": { href: () => "/system/assistant" },
    "back-to-the-instance-value": { when: ({ overridden }: Setting) => overridden },
  },
  dialogs: {
    setting,
    define,
    override: {
      kind: "confirm",
      values: (one: Setting, reading) => ({
        now: shown(one, one.value, reading),
        value: shown(one, one.instanceValue, reading),
      }),
      request: ({ key }: Setting) => ({ params: { key } }),
    },
    delete: {
      kind: "confirm",
      values: ({ key }: Setting) => ({ key }),
      typed: ({ key }: Setting) => key,
      request: ({ key }: Setting) => ({ params: { key } }),
    },
  },
};
