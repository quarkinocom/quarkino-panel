/**
 * The puzzle a backend may ask for before it checks another password.
 *
 * After a few failed sign-ins Quarkino answers with a prefix and a difficulty,
 * and wants a nonce for which `sha256("<prefix>:<nonce>")` starts with that
 * many zero bits. The answer costs a person a moment and a password-guessing
 * script a great deal. It is solved **in the browser**: solved on the panel's
 * server, it would be the panel paying the guesser's bill.
 *
 * SHA-256 is written out here because the platform's own, `crypto.subtle`, is
 * asynchronous: at one promise per hash the default sixteen bits (some 65,000
 * hashes) take seconds instead of a fraction of one, and it is missing over
 * plain http. The hash of everything before the nonce is taken once and
 * reused, since the prefix is most of the message.
 */
export interface ProofChallenge {
  prefix: string;
  difficulty: number;
}

/** Above this the wait stops being a moment. Quarkino itself stops at 24. */
const MAX_DIFFICULTY = 24;

/** Long enough to get work done, short enough that a frame is never missed. */
const SLICE_MS = 10;

/**
 * A nonce that solves the challenge, or `null` for one not worth attempting.
 *
 * Works in short slices with a pause between them, so the page goes on
 * painting and answering while it runs.
 */
export async function solveProof(
  { prefix, difficulty }: ProofChallenge,
  signal?: AbortSignal,
): Promise<string | null> {
  if (!Number.isInteger(difficulty) || difficulty < 0 || difficulty > MAX_DIFFICULTY) return null;

  const head = absorb(encode(`${prefix}:`));
  for (let n = 0; ;) {
    const until = Date.now() + SLICE_MS;
    do {
      const nonce = n.toString(36);
      if (leadingZeroBits(finish(head, nonce)) >= difficulty) return nonce;
      n++;
    } while (n % 64 !== 0 || Date.now() < until);

    await new Promise((resolve) => setTimeout(resolve, 0));
    signal?.throwIfAborted();
  }
}

/** Whether `nonce` solves the challenge: the check the backend makes. */
export function provesWork({ prefix, difficulty }: ProofChallenge, nonce: string): boolean {
  return nonce !== "" && leadingZeroBits(finish(absorb(encode(`${prefix}:`)), nonce)) >= difficulty;
}

/** SHA-256 as hex, exported so the tests can hold it against the platform's. */
export function sha256Hex(message: string): string {
  const words = finish(absorb(new Uint8Array(0)), message);
  return Array.from(words, (word) => (word >>> 0).toString(16).padStart(8, "0")).join("");
}

function leadingZeroBits(words: Int32Array): number {
  let bits = 0;
  for (const word of words) {
    const zeros = Math.clz32(word);
    bits += zeros;
    if (zeros < 32) break;
  }
  return bits;
}

/* ---- SHA-256 (FIPS 180-4) ------------------------------------------------ */

/** The state after the whole blocks so far, and the bytes left over. */
interface Midstate {
  state: Int32Array;
  rest: Uint8Array;
  length: number;
}

const encode = (text: string) => new TextEncoder().encode(text);

const PRIMES = (() => {
  const found: number[] = [];
  for (let n = 2; found.length < 64; n++) {
    if (found.every((prime) => n % prime !== 0)) found.push(n);
  }
  return found;
})();

/** The first 32 bits of the fractional part, which is how the standard defines its constants. */
const fraction = (x: number) => ((x - Math.floor(x)) * 0x100000000) | 0;
const INITIAL = Int32Array.from(PRIMES.slice(0, 8), (prime) => fraction(Math.sqrt(prime)));
const ROUND = Int32Array.from(PRIMES, (prime) => fraction(Math.cbrt(prime)));

function absorb(bytes: Uint8Array): Midstate {
  const state = INITIAL.slice();
  const whole = bytes.length - (bytes.length % 64);
  for (let at = 0; at < whole; at += 64) compress(state, bytes, at);
  return { state, rest: bytes.slice(whole), length: bytes.length };
}

function finish(head: Midstate, tail: string): Int32Array {
  const added = encode(tail);
  const used = head.rest.length + added.length;
  // The message, a 1 bit, zeros, and the length in bits as the last 8 bytes.
  const last = new Uint8Array(Math.ceil((used + 9) / 64) * 64);
  last.set(head.rest);
  last.set(added, head.rest.length);
  last[used] = 0x80;
  // 32 bits of length: a message here is never near the half gigabyte that needs more.
  new DataView(last.buffer).setUint32(last.length - 4, (head.length + added.length) * 8);

  const state = head.state.slice();
  for (let at = 0; at < last.length; at += 64) compress(state, last, at);
  return state;
}

const schedule = new Int32Array(64);
const rotr = (x: number, by: number) => (x >>> by) | (x << (32 - by));

function compress(state: Int32Array, bytes: Uint8Array, at: number): void {
  const w = schedule;
  for (let i = 0; i < 16; i++) {
    const j = at + i * 4;
    w[i] = (bytes[j]! << 24) | (bytes[j + 1]! << 16) | (bytes[j + 2]! << 8) | bytes[j + 3]!;
  }
  for (let i = 16; i < 64; i++) {
    const a = w[i - 15]!;
    const b = w[i - 2]!;
    const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
    const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
    w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
  }

  let [a, b, c, d, e, f, g, h] = state as unknown as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  for (let i = 0; i < 64; i++) {
    const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
    const t1 = (h + s1 + ((e & f) ^ (~e & g)) + ROUND[i]! + w[i]!) | 0;
    const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
    const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) | 0;
  }
  [a, b, c, d, e, f, g, h].forEach((value, i) => (state[i] = (state[i]! + value) | 0));
}
