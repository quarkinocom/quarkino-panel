import type { CatalogMeta } from "../types";

export const logTailEntry: CatalogMeta = {
  name: "LogTail",
  importPath: "@/components/ui/log-tail",
  sourcePath: "src/components/ui/log-tail.tsx",
  kind: "composed",
  summary: "A live log, followed or searched, over a connection that renews its own token.",
  whenNotToUse:
    "For output that has finished. A stored log is a document — fetch it, page it, and skip the socket, the buffer cap and the reconnect entirely.",
  keywords: ["log", "tail", "stream", "websocket", "live", "follow", "realtime", "console"],
  skills: [
    "data-layer",
    "security-review",
    "performance-budget",
    "window-manager",
    "component-standards",
  ],
  related: ["WindowProvider", "StatusChip"],
  variants: {},
  states: ["default", "loading", "error", "overflow", "disabled"],
  props: [
    {
      name: "resolve",
      type: "(signal: AbortSignal) => Promise<string>",
      required: true,
      description:
        "Fetches a fresh token and returns the URL, on every attempt — one-shot means one shot. The caller assembles it because the spec does so two ways, and the base never sees a token.",
    },
    {
      name: "suspended",
      type: "boolean",
      description:
        "From useWindowManager(): true while the window is minimised or the tab is hidden. The socket closes rather than idling, and resuming asks for a new token.",
    },
    {
      name: "capacity",
      type: "number",
      default: "5000",
      description:
        "Lines retained, dropped from the head. The end of a log is the part somebody is watching, and the count of what was dropped is shown rather than hidden.",
    },
    {
      name: "maxAttempts",
      type: "number",
      default: "6",
      description:
        "Consecutive failures before the connection gives up and says so, on a jittered backoff. Lower it where a viewer should report a dead stream quickly; the default is what a gateway restart needs.",
    },
    {
      name: "socketFactory",
      type: "(url: string) => SocketLike",
      description:
        "The same seam Transport has. There is no WebSocket server in the base, so without it the only connection state anybody could ever look at would be a failure.",
    },
  ],
  example: `<LogTail\n  label={node.name}\n  suspended={windows.isSuspended(windowId)}\n  resolve={async (signal) => {\n    const { data } = await api.post("/logs/token", { signal });\n    return \`\${data.connectionUrl}?token=\${data.token}\`;\n  }}\n/>`,
};
