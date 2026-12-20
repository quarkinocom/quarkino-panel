"use client";

import * as React from "react";

/**
 * This response's nonce, for the code that writes a `<style>` element at
 * runtime.
 *
 * The content security policy admits a `<style>` element only if it carries
 * the request's nonce. Next stamps the ones it writes; the root layout stamps
 * the ones it writes by hand; and five libraries write their own, each of which
 * has to be *handed* the value:
 *
 * | | how it takes the nonce |
 * |---|---|
 * | ApexCharts | `window.Apex.chart.nonce`, set by `nonce-bootstrap.ts` for every chart |
 * | Tiptap | `injectNonce` — `Editor` passes `useNonce()` |
 * | Radix `ScrollArea`, `Select` | a `nonce` prop on the viewport, which renders a `<style>` |
 * | Radix's scroll lock (`react-style-singleton`) | the `__webpack_nonce__` global, same script |
 * | FullCalendar | finds it itself, on the first `script[nonce]` in the page |
 *
 * | `input-otp` | a `nonce` prop — `OneTimeCodeInput` passes `useNonce()` |
 *
 * A component that renders its own `<style>`, or a library that injects one,
 * takes `useNonce()` the same way. What happens if one does not is a console
 * error — `Refused to apply inline style` — and the e2e console gate fails on
 * it. `input-otp` was found exactly that way: it appends an *empty* `<style>`
 * and fills it through `insertRule`, which CSP allows, and the empty element
 * is what was refused. The rest were found by reading each library's source
 * for where it creates one.
 *
 * The value arrives as a prop from the server layout, so it is the same in the
 * server render and the client's, and a component can pass it during SSR.
 */
const NonceContext = React.createContext<string | undefined>(undefined);

export function NonceProvider({
  nonce,
  children,
}: {
  nonce: string | undefined;
  children: React.ReactNode;
}) {
  return <NonceContext.Provider value={nonce}>{children}</NonceContext.Provider>;
}

/** The nonce for a `<style>` this component writes, or `undefined` with no policy. */
export function useNonce(): string | undefined {
  return React.useContext(NonceContext);
}
