import {
  deleteSpecFormGroup,
  getSpecForm,
  setSpecFormGroupTranslation,
  updateSpecFormGroup,
  updateSpecFormKey,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { ColumnBindings, FieldChoice, Reading, RowSource } from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";
import type { PageAction } from "@/lib/pages/schema";

import type { Standing } from "../translation/translation";

export type SpecForm = NonNullable<Answer<"getSpecForm">["form"]>;
export type Group = SpecForm["groups"][number];
export type Key = Group["keys"][number];
export type KeyType = Body<"addSpecFormKey">["type"];

/** A key as the page's table has it: its address needs its group's too. */
export type KeyRow = Key & { groupId: string };

export const KEY_TYPES: readonly KeyType[] = [
  "TEXT",
  "TEXTAREA",
  "BOOLEAN",
  "NUMBER",
  "SELECT",
  "MULTISELECT",
  "GROUP",
];

export const typeOptions = (types: readonly KeyType[], { words }: Reading): FieldChoice[] =>
  types.map((type) => ({ value: type, label: words(`type.${type}`) }));

export const thisForm = {
  operation: getSpecForm,
  pick: (answer: Answer<"getSpecForm">) => answer.form,
};

/** How much of a key is said in a language: its label, its unit and every option. */
export function sayingIn(key: Key, locale: string): Standing {
  const own = key.translations[locale] ?? {};
  const options = key.optionLabels[locale] ?? {};
  return standingOf([
    own.label,
    ...(key.unit ? [own.unit] : []),
    ...key.options.map((option) => options[option]),
  ]);
}
const standingOf = (said: readonly (string | undefined)[]): Standing => {
  const count = said.filter(Boolean).length;
  if (count === 0) return "missing";
  return count < said.length ? "partial" : "done";
};
const named = ({ description }: Pick<Group, "description">, said: Record<string, string> = {}) =>
  standingOf([said.name, ...(description ? [said.description] : [])]);

/** The parts of a form that have words, and how each stands in a language. */
export const partsOf = (form: SpecForm, { words }: Reading) => {
  const keys = form.groups.flatMap((group) => group.keys);
  return [
    {
      id: form.id,
      label: words("form-name"),
      in: (locale: string) => named(form, form.translations[locale]),
    },
    ...form.groups.map((group) => ({
      id: group.id,
      label: words("group-named", { name: group.name }),
      in: (locale: string) => named(group, group.translations[locale]),
    })),
    ...(keys.length > 0
      ? [
          {
            id: "keys",
            label: words("keys-row"),
            hint: words("keys-row-of"),
            in: (locale: string): Standing => {
              const each = keys.map((key) => sayingIn(key, locale));
              if (each.every((one) => one === "missing")) return "missing";
              return each.every((one) => one === "done") ? "done" : "partial";
            },
          },
        ]
      : []),
  ];
};

/** One group's keys, out of the answer the page has already read. */
export const keysOf = (groupId: string): RowSource<KeyRow> => ({
  operation: getSpecForm,
  pick: perAnswer((answer: Answer<"getSpecForm">): readonly KeyRow[] =>
    (answer.form?.groups ?? [])
      .filter((group) => group.id === groupId)
      .flatMap((group) => group.keys.map((key) => ({ ...key, groupId }))),
  ),
  rowId: (key) => key.id,
  rowName: (key) => key.label,
  rowParams: (key) => ({ groupId: key.groupId, keyId: key.id }),
});

export const keyColumns: ColumnBindings<KeyRow> = {
  l: { value: (key) => ({ title: key.label, subtitle: key.key }) },
  t: {
    value: (key, { words }) => [
      { label: words(`type.${key.type}`), tone: "info" },
      ...(key.unit ? [{ label: key.unit, tone: "neutral" as const }] : []),
      ...(key.isActive ? [] : [{ label: words("inactive"), tone: "neutral" as const }]),
    ],
  },
  r: { value: (key) => key.config.required === true },
  tr: {
    value: (key, { words }) => {
      const known = Object.keys(key.translations).filter(
        (locale) => sayingIn(key, locale) !== "missing",
      );
      return known.length === 0
        ? [{ label: words("untranslated"), tone: "warning" }]
        : known.map((locale) => ({
            label: locale.toUpperCase(),
            tone: sayingIn(key, locale) === "done" ? ("success" as const) : ("warning" as const),
          }));
    },
  },
};

/** The new key form’s other address, where the same fields change a key. */
export const EDIT_KEY: PageAction = {
  id: "edit-key",
  label: "words.edit-key",
  icon: "edit",
  operation: updateSpecFormKey,
  to: "view:keyForm",
};

/** What each group offers. The page draws every group, so the config has no one place for them. */
export const GROUP_ACTIONS: readonly PageAction[] = [
  {
    id: "edit-group",
    label: "words.edit-group",
    icon: "edit",
    operation: updateSpecFormGroup,
    to: "dialog:editGroup",
  },
  {
    id: "translate-group",
    label: "words.translate-group",
    icon: "languages",
    operation: setSpecFormGroupTranslation,
    to: "dialog:translateGroup",
  },
  {
    id: "delete-group",
    label: "words.delete-group",
    icon: "trash",
    tone: "danger",
    operation: deleteSpecFormGroup,
    to: "dialog:deleteGroup",
  },
];
