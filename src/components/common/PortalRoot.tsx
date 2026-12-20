import { PORTAL_ROOT_ID } from "@/components/ui/portal-container";

/**
 * The element every layered surface portals into, mounted once in the app
 * shell as a direct child of `<body>` — nothing above it can create a stacking
 * context, so the layering scale is the only thing that decides what sits on
 * top.
 *
 * The id and the hook the primitives read are `ui/portal-container.ts`. This is
 * the one piece that is a component rather than a module, and only the root
 * layout renders it, so it stays out of the primitive layer.
 */
export function PortalRoot() {
  return <div id={PORTAL_ROOT_ID} />;
}
