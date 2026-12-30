/**
 * This browser's own push subscription: asking for it, and giving it up.
 *
 * The worker shows what arrives and nothing else (`public/push-worker.js`).
 */
const WORKER = "/push-worker.js";

export function supportsPush(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** The instance's public key, as the browser takes it. */
export function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(key.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
}

const sameKey = (held: ArrayBuffer | null, wanted: Uint8Array) => {
  if (!held) return false;
  const bytes = new Uint8Array(held);
  return bytes.length === wanted.length && bytes.every((byte, at) => byte === wanted[at]);
};

export interface Subscribed {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/**
 * Asks the browser, on a press and never on loading: a refusal is hard to take
 * back. `null` when the person, or the browser for them, said no.
 */
export async function subscribeToPush(publicKey: string): Promise<Subscribed | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  await navigator.serviceWorker.register(WORKER);
  const { pushManager } = await navigator.serviceWorker.ready;
  const applicationServerKey = keyBytes(publicKey);
  const held = await pushManager.getSubscription();
  // One made with an earlier key gets nothing any more, and stands in the way.
  if (held && !sameKey(held.options.applicationServerKey, applicationServerKey))
    await held.unsubscribe();
  try {
    const made = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
    const { endpoint, keys } = made.toJSON();
    if (!endpoint || !keys?.p256dh || !keys.auth) return null;
    return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
  } catch (error) {
    if ((error as { name?: unknown } | null)?.name === "NotAllowedError") return null;
    throw error;
  }
}

/** The browser's half, once the server no longer sends to it. */
export async function unsubscribeFromPush(): Promise<void> {
  if (!supportsPush()) return;
  const worker = await navigator.serviceWorker.getRegistration();
  await (await worker?.pushManager.getSubscription())?.unsubscribe();
}
