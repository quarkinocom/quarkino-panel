import { useQuery } from "@tanstack/react-query";

import { getField } from "@/lib/forms/registry";
import type { FieldMetadata } from "@/lib/forms/types";
import type { AppError } from "@/lib/api/app-error";
import { listSettings } from "@/lib/api/generated/quarkino-operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer, Row } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";

export type Setting = Row<"listSettings", "settings">;

/** A heading, named by the server in the reader's language. */
export type Group = Answer<"listSettings">["groups"][number];

/** The settings under the server's headings, in the server's order. */
export function byGroup({ groups, settings }: Settings): (Group & { settings: Setting[] })[] {
  return groups.flatMap((group) => {
    const own = settings.filter((setting) => setting.group === group.key);
    return own.length === 0
      ? []
      : [{ ...group, settings: own.toSorted((a, b) => a.sortOrder - b.sortOrder) }];
  });
}

/** A credential: the server takes one and never answers it. */
export const isSecret = ({ isSecret: secret }: Setting) => secret === true;
/** One the instance made for itself. It is deleted to have a new one made. */
export const isOwnSecret = (setting: Setting) => isSecret(setting) && setting.clearable === false;

interface Option {
  value: string;
  label: string;
}
const optionsOf = ({ config }: Setting): Option[] => {
  const options = config?.options;
  return Array.isArray(options)
    ? options.map(({ value, label }: { value: unknown; label?: string }) => ({
        value: String(value),
        label: label ?? String(value),
      }))
    : [];
};

/** A value as a person reads it. */
export function shown(setting: Setting, value: unknown, { words, locale }: Reading): string {
  if (isSecret(setting)) return words(setting.isSet ? "set" : "not-set");
  if (value === null || value === undefined || value === "") return words("not-set");
  if (typeof value === "boolean") return words(value ? "yes" : "no");
  if (typeof value === "number") return new Intl.NumberFormat(locale).format(value);
  const option = optionsOf(setting).find((one) => one.value === value);
  return option?.label ?? (typeof value === "string" ? value : JSON.stringify(value));
}

/** The two whose bounds have a hole in them, which a smallest and a largest cannot say. */
const ZERO_OR: Readonly<Record<string, [min: number, max: number]>> = {
  auth_session_max_days: [1, 3650],
  auth_otp_resend_after_seconds: [30, 300],
};

/** What a number may be, as the server declares it. */
function boundsOf({ key, type, config }: Setting, { words, locale }: Reading): string[] {
  if (type !== "NUMBER") return [];
  const say = (value: unknown) =>
    typeof value === "number" ? new Intl.NumberFormat(locale).format(value) : null;
  const hole = ZERO_OR[key];
  if (hole) return [words("zero-or", { low: say(hole[0])!, high: say(hole[1])! })];
  const min = say(config?.min);
  const max = say(config?.max);
  return [
    ...(min && max ? [words("bounds", { low: min, high: max })] : []),
    ...(min && !max ? [words("at-least", { low: min })] : []),
    ...(max && !min ? [words("at-most", { high: max })] : []),
    ...(config?.integer === true ? [words("whole")] : []),
  ];
}

/** The box that empties a secret, beside the secret's own. */
export const clearKey = (key: string) => `clear:${key}`;
export const isClearable = (setting: Setting) =>
  isSecret(setting) && setting.clearable === true && setting.isSet === true;

/** A setting as the schema form reads a field, under its own key. */
export function fieldsOf(setting: Setting, reading: Reading): FieldMetadata[] {
  const { words } = reading;
  const secret = isSecret(setting);
  const about = [
    setting.key,
    ...(setting.isPublic ? [words("public")] : []),
    ...(setting.overridden
      ? [
          words("overridden"),
          words("instance-value", { value: shown(setting, setting.instanceValue, reading) }),
        ]
      : setting.overridable
        ? [words("overridable")]
        : []),
    ...boundsOf(setting, reading),
    ...(secret ? [words(isOwnSecret(setting) ? "own-secret-help" : "secret-help")] : []),
  ];
  const field: FieldMetadata = {
    key: setting.key,
    type: secret ? "PAGE_PASSWORD" : setting.type === "IMAGE" ? "SETTING_IMAGE" : setting.type,
    label: setting.label,
    help: about.join(" · "),
    required: false,
    config: {
      // The bounds with a hole are left to the server, which would take 0.
      ...(setting.type === "NUMBER" && !ZERO_OR[setting.key]
        ? (setting.config as FieldMetadata["config"])
        : {}),
      ...(setting.type === "SELECT" && { options: optionsOf(setting) }),
      ...(setting.type === "IMAGE" && { placeholder: words("find-image") }),
      ...(secret && {
        autocomplete: "off",
        placeholder: words(setting.isSet ? "secret-set" : "not-set"),
      }),
    },
  };
  return isClearable(setting)
    ? [
        field,
        {
          key: clearKey(setting.key),
          type: "BOOLEAN",
          label: words("clear-secret", { label: setting.label }),
          help: words("clear-help"),
          required: false,
        },
      ]
    : [field];
}

/** What a form opens on. A secret opens empty, and only a new one is sent. */
export const heldBy = (setting: Setting): unknown =>
  isSecret(setting) ? "" : (setting.value ?? undefined);

/** An empty box is no value, and `null` is how the contract says it. */
export const sentFor = (value: unknown): unknown =>
  value === "" || value === undefined ? null : value;

/**
 * Whether the form holds something else than it opened on. Compared after the
 * field's own reading and writing of it: a phone number the control only spaced
 * differently is not a change.
 */
export function isChanged(field: FieldMetadata, opened: unknown, value: unknown): boolean {
  if (field.readOnly) return false;
  const entry = getField(field.type);
  const parsed =
    opened === undefined
      ? entry?.empty?.(field)
      : entry?.parse
        ? entry.parse(opened, field)
        : opened;
  const written = entry?.serialise ? entry.serialise(parsed, field) : parsed;
  return JSON.stringify(sentFor(written)) !== JSON.stringify(sentFor(value));
}

const PAGE = 100;

export interface Settings {
  groups: readonly Group[];
  settings: readonly Setting[];
}

/** Every setting this operator may see, and the headings to show them under. */
export function useSettings() {
  const { config } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  return useQuery<Settings, AppError>({
    queryKey: queryKeys.detail(root, resourceOf(config, listSettings), "all"),
    queryFn: async ({ signal }) => {
      const settings: Setting[] = [];
      for (let page = 1; ; page++) {
        const answer = await api.request<Answer<"listSettings">>({
          method: "GET",
          path: listSettings.path,
          query: { page: String(page), pageSize: String(PAGE), sort: "key" },
          signal,
        });
        settings.push(...answer.settings);
        if (settings.length >= answer.total || answer.settings.length === 0) {
          return { groups: answer.groups, settings };
        }
      }
    },
  });
}
