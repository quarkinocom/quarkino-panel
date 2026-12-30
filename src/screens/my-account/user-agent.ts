import type { Reading } from "@/lib/pages/binding";

/**
 * The browser and the system a `User-Agent` names, for a list of an operator's
 * own devices. A guess to recognise a device by, never something to decide on.
 */
const BROWSERS: [name: string, pattern: RegExp][] = [
  // Order matters: each of these also carries the names below it.
  ["Edge", /\bEdgA?\//],
  ["Opera", /\bOPR\//],
  ["Samsung Internet", /\bSamsungBrowser\//],
  ["Firefox", /\b(?:Firefox|FxiOS)\//],
  ["Chrome", /\b(?:Chrome|CriOS)\//],
  ["Safari", /\bSafari\//],
];

const SYSTEMS: [name: string, pattern: RegExp][] = [
  ["iOS", /\b(?:iPhone|iPad|iPod)\b/],
  ["Android", /\bAndroid\b/],
  ["Windows", /\bWindows\b/],
  ["macOS", /\bMac OS X\b/],
  ["Linux", /\bLinux\b/],
];

const named = (list: typeof BROWSERS, agent: string) =>
  list.find(([, pattern]) => pattern.test(agent))?.[0] ?? null;

export function readUserAgent(agent: string | null | undefined): {
  browser: string | null;
  system: string | null;
} {
  return { browser: named(BROWSERS, agent ?? ""), system: named(SYSTEMS, agent ?? "") };
}

/** The browser and the system it is on, in the reader's words. */
export function deviceName(agent: string | null | undefined, { words }: Reading): string {
  const { browser, system } = readUserAgent(agent);
  if (browser && system) return words("browser-on", { browser, system });
  return browser ?? system ?? words("unknown-browser");
}
