/**
 * A video in the flow of the text.
 *
 * Tiptap ships an Image node and no video one, and the two are not the same
 * problem: an image is a leaf that the browser lays out from its own
 * intrinsic size, and a video is a leaf with *controls* — which means the
 * editor has to stop treating clicks inside it as text selection, or the
 * operator can never press play.
 *
 * `atom: true` is what does that. The node is a single indivisible thing to
 * ProseMirror, so a click lands on the `<video>` element rather than putting a
 * caret inside it.
 *
 * It renders a plain `<video controls>` with no autoplay and no loop, which
 * `ux` would ask for anyway: media that starts on its own is media that starts
 * during a meeting.
 */
import { Node, mergeAttributes } from "@tiptap/core";

export interface VideoOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    video: {
      setVideo: (options: { src: string; poster?: string; title?: string }) => ReturnType;
    };
  }
}

export const Video = Node.create<VideoOptions>({
  name: "video",
  group: "block",
  // Not a container: nothing goes inside it, and a caret that can be placed
  // inside a media element is a caret nobody can get out of.
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return { HTMLAttributes: {} };
  },

  addAttributes() {
    return {
      src: { default: null },
      poster: { default: null },
      title: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "video[src]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "video",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        controls: "true",
        preload: "metadata",
        // No `autoplay`, no `loop`, no `muted`: a document that plays itself
        // when somebody scrolls past is a document nobody opens twice.
      }),
    ];
  },

  addCommands() {
    return {
      setVideo:
        (options) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: options }),
    };
  },
});
