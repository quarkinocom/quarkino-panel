import { listDivisionPacks } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import type { Chip, Reading, RecordSource } from "@/lib/pages/binding";

import { isImported, levelName } from "./places";

export type PackDetail = Answer<"getDivisionPack">;
export type Pack = Answer<"listDivisionPacks">["items"][number];
export type Conflict = NonNullable<Pack["install"]>["conflicts"][number];
export type Removal = {
  deleted: number;
  retired: number;
  namesKept: number;
  because: Record<string, number>;
};

export const packs: RecordSource<readonly Pack[]> = {
  operation: listDivisionPacks,
  pick: (answer: Answer<"listDivisionPacks">) => answer.items,
};

const TONES: Readonly<Record<string, Chip["tone"]>> = {
  INSTALLING: "info",
  UNINSTALLING: "info",
  INSTALLED: "success",
  FAILED: "danger",
};

export const statusChip = ({ install }: Pack, { words }: Reading): Chip => ({
  label: words(`status-${install?.status ?? "NONE"}`),
  tone: (install && TONES[install.status]) ?? "neutral",
});

/** A job is running for it, and the server starts no other. */
export const isBusy = ({ install }: Pack) =>
  install?.status === "INSTALLING" || install?.status === "UNINSTALLING";
export const isInstalled = ({ install }: Pack) => install?.status === "INSTALLED";

/** The packs it stands on that are not there yet: the server refuses its install until they are. */
export const unmet = ({ requires }: Pack, all: readonly Pack[]) =>
  requires.filter((key) => !all.some((one) => one.key === key && isInstalled(one)));

export const titleOf = (key: string, all: readonly Pack[]) =>
  all.find((one) => one.key === key)?.title ?? key;

export const levelsOf = ({ levels }: Pack, reading: Reading) =>
  levels.map((level) => levelName(level, reading)).join(reading.locale === "fa" ? "، " : ", ");

export const versionOf = ({ version, install }: Pack, { words }: Reading): string =>
  install?.version && install.updateAvailable
    ? words("version-ready", { installed: install.version, ready: version })
    : (install?.version ?? version);

/** The day a source was read, which has no hour. */
export const readOn = (retrieved: string, { locale }: Reading) =>
  formatDate(retrieved, { locale }) ?? retrieved;

export function countryName(code: string, { locale }: Reading): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export const heldBy = ({ heldBy: key }: Conflict, { words }: Reading) =>
  isImported(key) ? words("from-file") : words("held-by-pack", { key });

/** The server takes over what a file wrote, and never what another pack did. */
export const adoptable = (conflicts: readonly Conflict[]) =>
  conflicts.length > 0 && conflicts.every(({ heldBy: key }) => isImported(key));

/** What an uninstall does, a line each, and nothing that does not happen. */
export function removalLines(removal: Removal, { words }: Reading): string[] {
  const why = Object.entries(removal.because).flatMap(([what, count]) =>
    count > 0 && ["address", "shippingZone", "promotion", "placeBelow"].includes(what)
      ? [words(`because-${what}`, { count })]
      : [],
  );
  return [
    words("gone", { count: removal.deleted }),
    ...(removal.retired > 0 ? [words("kept-retired", { count: removal.retired }), ...why] : []),
    ...(removal.namesKept > 0 ? [words("names-kept", { count: removal.namesKept })] : []),
  ];
}
