import type { CatalogMeta } from "../types";

export const connectionBannerEntry: CatalogMeta = {
  name: "ConnectionBanner",
  importPath: "@/components/ui/connection-banner",
  sourcePath: "src/components/ui/connection-banner.tsx",
  kind: "composed",
  summary:
    "A sentence while the browser believes the connection is gone, and a refresh offered when it returns.",
  whenNotToUse:
    "It is mounted once, by the admin shell; a screen does not draw its own. It decides nothing: navigator.onLine is a hint, so the banner says the operator may be offline and every request still goes out. A failure that did happen belongs to the thing that failed — ErrorState, a form's error, a toast — and a request made offline already says so in its own message. It does not refetch on reconnect: the cache's refetchOnReconnect is off on purpose, and this is the operator's way to ask.",
  keywords: [
    "offline",
    "connection lost",
    "network",
    "reconnect",
    "no internet",
    "connectivity banner",
  ],
  skills: ["loading-and-feedback", "data-layer", "a11y-rtl"],
  related: ["Alert", "Toast", "ErrorState"],
  variants: { connection: ["offline", "back"] },
  states: ["default"],
  props: [
    {
      name: "onRefresh",
      type: "() => void",
      description:
        "Asks again for what is on screen; the shell passes the cache's invalidateQueries. Absent, and the banner offers no refresh.",
    },
    {
      name: "online",
      type: "boolean",
      description:
        "The connection as the caller knows it. Omit it to read the browser's own hint, which is what the shell does.",
    },
  ],
  example: `<ConnectionBanner onRefresh={() => queryClient.invalidateQueries()} />`,
};
