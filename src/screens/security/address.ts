/** An address or a range, v4 or v6, as it is typed. The server judges it; this only reads it. */
const OCTET = "(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)";
export const TARGET = `^(?:${OCTET}(?:\\.${OCTET}){3}|[0-9a-fA-F]*:[0-9a-fA-F:.]*)(?:/\\d{1,3})?$`;

const isWhole = new RegExp(TARGET);

/** One IPv6 address, and not a range of them. */
export const isV6 = (target: string): boolean =>
  isWhole.test(target) && target.includes(":") && !target.includes("/");

/** The eight groups of an IPv6 address, or null for what is not one. */
function groupsOf(address: string): string[] | null {
  // An IPv4 address written at the end stands for the last two groups.
  const plain = address.replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_all, ...parts: string[]) => {
    const [a = 0, b = 0, c = 0, d = 0] = parts.slice(0, 4).map(Number);
    return `${(a * 256 + b).toString(16)}:${(c * 256 + d).toString(16)}`;
  });
  const halves = plain.split("::");
  if (halves.length > 2) return null;
  const [start = [], end = []] = halves.map((half) => (half ? half.split(":") : []));
  const missing = 8 - start.length - end.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...start, ...Array<string>(missing).fill("0"), ...end];
  return groups.every((group) => /^[0-9a-f]{1,4}$/i.test(group)) ? groups : null;
}

/** The /64 an IPv6 address is in: what one network is given, and one device moves about in. */
export function networkOf(address: string): string | null {
  const groups = groupsOf(address);
  if (!groups) return null;
  const network = groups.slice(0, 4).map((group) => Number.parseInt(group, 16).toString(16));
  return `${network.join(":")}::/64`;
}

/** How many addresses an IPv4 range holds; null for one address and for IPv6, whose number says nothing. */
export function sizeOf(target: string): number | null {
  if (!isWhole.test(target) || target.includes(":")) return null;
  const [, bits] = target.split("/");
  if (bits === undefined || Number(bits) > 32) return null;
  return 2 ** (32 - Number(bits));
}
