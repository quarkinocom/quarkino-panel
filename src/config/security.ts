/**
 * What this panel's browser is allowed to load, and from where. **The fork's
 * edit surface for the security headers**.
 *
 * The base sends a strict policy — its own origin, a per-request nonce for
 * script, and nothing else — and then admits two origins on its own, at
 * runtime, because every deployment needs them and none should have to list
 * them by hand:
 *
 * - the backend's origin (`API_PUBLIC_URL`, or `API_BASE_URL` without one), for
 *   images and media it serves, and
 * - the branding endpoint's origin (`BRANDING_CONFIG_URL`), for a logo it hosts.
 *
 * Everything else a fork's screens reach goes here. Each list takes CSP source
 * expressions — an origin (`https://cdn.example.com`), a scheme (`wss:`) or a
 * keyword in quotes — and is **added** to the base's list, never substituted
 * for it. `docs/FORK.md` walks through the common cases.
 *
 * A source that names a whole scheme (`https:`) is legal and is almost always
 * the wrong answer: it admits every host on the internet for that kind of
 * resource, which is what the policy exists to prevent.
 */
export interface SecurityConfig {
  /** `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`. The data route is same-origin. */
  connectSrc: readonly string[];
  /** Images beyond the panel, the backend and the branding endpoint. */
  imgSrc: readonly string[];
  /** Audio and video beyond the panel and the backend. */
  mediaSrc: readonly string[];
  /** What the panel may embed in an `<iframe>`. */
  frameSrc: readonly string[];
  /**
   * Who may embed **the panel** in an `<iframe>`. Empty is `'none'`: an admin
   * panel framed by another site is the clickjacking attack, so a fork that
   * lists anything here is deciding to be framed.
   */
  frameAncestors: readonly string[];
  /**
   * `Strict-Transport-Security`, sent by a production build only. A plain
   * max-age and nothing else by default: `includeSubDomains` commits every
   * subdomain of the fork's domain to HTTPS, which is the fork's decision
   * about its own domain rather than the base's.
   */
  hsts: { maxAge: number; includeSubDomains: boolean };
}

export const securityConfig: SecurityConfig = {
  connectSrc: [],
  imgSrc: [],
  mediaSrc: [],
  // `YouTubeEmbed` is the one component in the base that frames a third party,
  // and only from YouTube's privacy-enhanced host, only after a press.
  frameSrc: ["https://www.youtube-nocookie.com"],
  frameAncestors: [],
  hsts: { maxAge: 31_536_000, includeSubDomains: false },
};
