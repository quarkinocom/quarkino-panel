import { useQuery } from "@tanstack/react-query";

import { getField } from "@/lib/forms/registry";
import type { FieldMetadata } from "@/lib/forms/types";
import type { AppError } from "@/lib/api/app-error";
import { listSettings } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Row } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";

export type Setting = Row<"listSettings", "settings">;

/** The groups the core ships, which have a name here. A project's own shows its key. */
export const GROUPS = [
  "general",
  "branding",
  "contact",
  "social",
  "frontend",
  "seo",
  "search",
  "media",
  "ugc",
  "legal",
  "commerce",
  "commerce_warranty",
  "payments",
  "wallet",
  "cases",
  "automation",
  "notifications",
  "realtime",
  "clients",
  "security",
  "locales",
  "instance",
] as const;

const known = (group: string) => (GROUPS as readonly string[]).includes(group);
export const groupName = (group: string, { words }: Reading) =>
  known(group) ? words(`group.${group}`) : group;

/** The core's order first, and what a project added after it by its key. */
export function byGroup(settings: readonly Setting[]): [group: string, settings: Setting[]][] {
  const groups = new Map<string, Setting[]>();
  for (const setting of settings) {
    const own = groups.get(setting.group);
    if (own) own.push(setting);
    else groups.set(setting.group, [setting]);
  }
  const place = (group: string) =>
    known(group) ? (GROUPS as readonly string[]).indexOf(group) : GROUPS.length;
  return [...groups]
    .toSorted(([a], [b]) => place(a) - place(b) || a.localeCompare(b, "en"))
    .map(([group, own]) => [group, own.toSorted((a, b) => a.sortOrder - b.sortOrder)]);
}

/**
 * The contract does not say which settings hold a secret, so the core's own
 * are named here. Their value never reaches the page, whatever it looks like.
 */
const OWN_SECRETS = ["content_preview_secret", "revalidate_webhook_secret", "address_hash_key"];
const TYPED_SECRETS = ["security_captcha_secret", "wallet_cafebazaar_api_secret"];
/** The envelope a stored secret comes in: a version and three parts. */
const ENVELOPE = /^v\d+:[^:]+:[^:]+:[^:]+$/;

export const isOwnSecret = ({ key }: Setting) => OWN_SECRETS.includes(key);
export const isSecret = (setting: Setting) =>
  isOwnSecret(setting) ||
  TYPED_SECRETS.includes(setting.key) ||
  [setting.value, setting.instanceValue].some(
    (value) => typeof value === "string" && ENVELOPE.test(value),
  );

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
  if (value === null || value === undefined || value === "") return words("not-set");
  if (isSecret(setting)) return words("set");
  if (typeof value === "boolean") return words(value ? "yes" : "no");
  if (typeof value === "number") return new Intl.NumberFormat(locale).format(value);
  const option = optionsOf(setting).find((one) => one.value === value);
  return option?.label ?? (typeof value === "string" ? value : JSON.stringify(value));
}

/** A setting as the schema form reads a field, under its own key. */
export function fieldOf(setting: Setting, reading: Reading): FieldMetadata {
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
    ...(isOwnSecret(setting) ? [words("own-secret-help")] : []),
    ...(secret && !isOwnSecret(setting) ? [words("secret-help")] : []),
    ...(setting.type === "IMAGE" ? [words("image-help")] : []),
  ];
  const type = isOwnSecret(setting)
    ? "TEXT"
    : secret
      ? "PAGE_PASSWORD"
      : setting.type === "IMAGE"
        ? "PAGE_LATIN"
        : setting.type;
  return {
    key: setting.key,
    type,
    label: setting.label,
    help: about.join(" · "),
    required: false,
    readOnly: isOwnSecret(setting) || setting.type === "IMAGE" || undefined,
    config: {
      ...(setting.type === "NUMBER" && setting.config),
      ...(setting.type === "SELECT" && { options: optionsOf(setting) }),
      ...(secret && { autocomplete: "off" }),
    },
  };
}

/** What a form opens on. A secret opens empty, and only a new one is sent. */
export const heldBy = (setting: Setting, reading: Reading): unknown =>
  isOwnSecret(setting)
    ? shown(setting, setting.value, reading)
    : isSecret(setting)
      ? ""
      : (setting.value ?? undefined);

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

/** Every setting this operator may see. No operation answers the groups alone. */
export function useSettings() {
  const { config } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  return useQuery<readonly Setting[], AppError>({
    queryKey: queryKeys.detail(root, resourceOf(config, listSettings), "all"),
    queryFn: async ({ signal }) => {
      const settings: Setting[] = [];
      for (let page = 1; ; page++) {
        const { items, hasMore } = await api.list<Setting>(
          listSettings.path,
          listSettings.list,
          { ...emptyListQuery(PAGE), page, sort: [{ field: "key", dir: "asc" }] },
          signal,
        );
        settings.push(...items);
        if (!hasMore || items.length === 0) return settings;
      }
    },
  });
}
