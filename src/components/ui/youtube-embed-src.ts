/**
 * Where `YouTubeEmbed`'s player is loaded from, and with what.
 *
 * **`www.youtube-nocookie.com`, YouTube's privacy-enhanced host.** The
 * ordinary `www.youtube.com/embed/…` sets YouTube's cookies the moment the
 * frame loads; this one sets none until the viewer plays. The embed
 * parameters are the same on both hosts.
 *
 * `autoplay=1` because the frame only exists once somebody has pressed play
 * on the facade in front of it: without it, one press would load a player
 * and a second would start it.
 *
 * A `.ts` beside the component rather than a line in it, so the host, the
 * parameter and the escaping are a test's to hold — a video id is data, and
 * an id carrying a `/` or a `?` must not be able to reach a different path.
 */
export const YOUTUBE_EMBED_ORIGIN = "https://www.youtube-nocookie.com";

export function youTubeEmbedSrc(videoId: string): string {
  return `${YOUTUBE_EMBED_ORIGIN}/embed/${encodeURIComponent(videoId)}?autoplay=1`;
}
