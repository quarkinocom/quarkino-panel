import type { Body } from "@/lib/api/shapes";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { Reading } from "@/lib/pages/binding";

import type { Specs } from "./entries";

type Group = NonNullable<Specs["form"]>["groups"][number];
type SpecKey = Group["keys"][number];

/** The groups and keys still in use: the answer has the retired ones too. */
export const activeGroups = ({ form }: Specs): Group[] =>
  (form?.groups ?? [])
    .filter(({ isActive }) => isActive)
    .map((group) => ({ ...group, keys: group.keys.filter(({ isActive }) => isActive) }));

const isMany = ({ type }: SpecKey) => type === "MULTISELECT";
/** A repeated group of values: nothing here draws one, and it is sent back as it came. */
const isDrawn = ({ type }: SpecKey) => type !== "GROUP";

/** An id may hold a dot, which a form reads as a step down. */
const groupKey = (index: number) => `g${index}`;
const keyName = (index: number) => `k${index}`;

/**
 * The sheet as a form: a switch for each group and each key, and a box for each
 * key that is on.
 */
export function sheetFields(sheet: Specs, typed: FormValues, reading: Reading): FieldMetadata[] {
  const { words } = reading;
  return activeGroups(sheet).map((group, at): FieldMetadata => {
    const held = (typed[groupKey(at)] ?? {}) as FormValues;
    return {
      key: groupKey(at),
      type: "GROUP",
      label: group.name,
      help: group.description,
      required: false,
      fields: [
        { key: "on", type: "BOOLEAN", label: words("group-on"), required: false },
        ...(held.on === false
          ? []
          : group.keys.flatMap((key, index): FieldMetadata[] => {
              const on = `${keyName(index)}-on`;
              return [
                ...(held[on] === false || !isDrawn(key)
                  ? []
                  : [
                      {
                        key: keyName(index),
                        type: key.type,
                        label: key.label,
                        help: key.unit,
                        required: false,
                        config: {
                          ...key.config,
                          options: key.options.map((value) => ({ value, label: value })),
                        },
                      },
                    ]),
                {
                  key: on,
                  type: "CHECKBOX",
                  label: words("key-on", { name: key.label }),
                  required: false,
                },
              ];
            })),
      ],
    };
  });
}

export const sheetValues = (sheet: Specs): FormValues =>
  Object.fromEntries(
    activeGroups(sheet).map((group, at) => [
      groupKey(at),
      {
        on: !sheet.disabledGroupIds.includes(group.id),
        ...Object.fromEntries(
          group.keys.flatMap((key, index) => [
            [keyName(index), sheet.values[key.id]],
            [`${keyName(index)}-on`, !sheet.disabledKeyIds.includes(key.id)],
          ]),
        ),
      },
    ]),
  );

const isBlank = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

/** The whole sheet, because it replaces the whole. A value beside a switch that is off is refused. */
export function sheetBody(values: FormValues, sheet: Specs): Body<"setEntrySpecs"> {
  const off: { groups: string[]; keys: string[] } = { groups: [], keys: [] };
  const own: Record<string, unknown> = {};
  activeGroups(sheet).forEach((group, at) => {
    const held = (values[groupKey(at)] ?? {}) as FormValues;
    if (held.on === false) off.groups.push(group.id);
    group.keys.forEach((key, index) => {
      // The switches of a group that is off are not drawn, and stay as they were.
      const on = held[`${keyName(index)}-on`] ?? !sheet.disabledKeyIds.includes(key.id);
      if (on === false) off.keys.push(key.id);
      if (on === false || held.on === false) return;
      const value = isDrawn(key) ? held[keyName(index)] : sheet.values[key.id];
      if (!isBlank(value)) own[key.id] = value;
    });
  });
  return {
    values: own,
    disabledGroupIds: off.groups,
    disabledKeyIds: off.keys,
    version: sheet.version,
  };
}

/** The server names a key by its id, and the form by its place. */
export function sheetErrors(
  errors: Readonly<Record<string, string>>,
  sheet: Specs,
): Record<string, string> {
  const paths = new Map(
    activeGroups(sheet).flatMap((group, at) =>
      group.keys.map(({ id }, index) => [id, `${groupKey(at)}.${keyName(index)}`] as const),
    ),
  );
  return Object.fromEntries(
    Object.entries(errors).map(([name, message]) => [
      paths.get(name.replace(/^values\./, "")) ?? name,
      message,
    ]),
  );
}

export function specValue(key: SpecKey, value: unknown, { words }: Reading): string | null {
  if (isBlank(value)) return null;
  if (typeof value === "boolean") return words(value ? "yes" : "no");
  if (!isDrawn(key)) return words("rows", { count: Array.isArray(value) ? value.length : 1 });
  const text = isMany(key) && Array.isArray(value) ? value.join(" · ") : String(value);
  return key.unit ? `${text} ${key.unit}` : text;
}
