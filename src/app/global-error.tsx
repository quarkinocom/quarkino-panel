"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { prefersDark } from "@/context/theme-init";
import { themeInitScript } from "@/context/ThemeProvider";
import { useErrorReference } from "@/lib/errors/client";
import words from "../../messages/global-error.json";

import "./globals.css";

/**
 * The root layout itself threw, and everything the panel provides went with it.
 *
 * `global-error.tsx` **replaces** the root layout rather than rendering inside
 * it, which is what makes this file different in kind from `error.tsx`. There
 * is no `NextIntlClientProvider`, so `useTranslations` would throw here — on
 * the page whose whole job is to survive a throw. There is no
 * `DirectionProvider`, no branding, no font variables, and Next's own
 * documentation says global styles are not included either. It has to render
 * its own `<html>` and `<body>`, and it cannot export `metadata`.
 *
 * So each of those is answered explicitly rather than inherited:
 *
 * **The stylesheet** is imported here. Without it the tokens do not exist and
 * this page is unstyled text on the browser's own white.
 *
 * **The theme** is the same one-line script the root layout runs. Next's docs
 * are explicit that an app-level theme class does not reach this page and that
 * applying it here is the caller's job; the script is exported from
 * `ThemeProvider` precisely so there is one copy of it.
 *
 * **The locale cannot be known**, and pretending otherwise is worse than
 * saying so. The cookie is not readable from a client component's first
 * render, and reading it after mount would swap the language under the reader.
 * More to the point: what threw is the root layout, which is the thing that
 * resolves the locale — building this page on top of it would be building on
 * the thing that just fell over. **So it says the sentence in both languages**,
 * each in its own `lang` and `dir`. That is a real technique for a last-resort
 * page rather than a shrug, and it costs one extra line of text.
 *
 * **The words are in `messages/`, in a file of their own**, and the reason is a
 * measurement rather than tidiness. Importing `messages/en.json` and
 * `messages/fa.json` to reach four strings put **27.4 KB gzipped into every
 * route's First Load JS** — a client component's imports land in the shared
 * chunk, and there is no tree-shaking a JSON module. Measured by building it
 * three ways: with the two imports every route was +30.0 KB, without them
 * +2.6 KB, and this page's own route went 208.2 KB to 180.7 KB.
 *
 * So `messages/global-error.json` holds those four strings in both locales at
 * once, which is also what this page needs — it cannot pick one. It stays under
 * `messages/` because non-negotiable 2 is about a fork being able to translate
 * every word a person reads, and a string hidden in a `.ts` file is a string a
 * translator never finds.
 *
 * **Nothing but the digest is shown.** Same rule as `RouteError`, and it
 * matters more here: this error came from the root layout, which is where the
 * branding fetch and the session live. A client error has no digest and gets
 * a reference made in the browser, which the reporter receives too.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  /**
   * The script below paints the theme before hydration; this puts it back
   * after.
   *
   * Measured rather than assumed, and it is the second thing about this file
   * that only opening it could have found. The script runs, `<html>` gets
   * `class="dark"`, and then **hydration wipes it** — this component renders
   * `<html>` with no `className`, so React reconciles the attribute to nothing.
   * The root layout does not hit this because its `<html>` carries the font
   * variables as a real `className` that React is managing on purpose.
   *
   * Giving this one a className would mean deciding the theme during a server
   * render that cannot read `localStorage`, which is the whole reason the
   * script exists. So both: the script for the first paint, this for after
   * hydration. It reads no state and sets none — it re-applies a class React
   * removed on its way past.
   */
  React.useEffect(() => {
    // The script's own rule — the stored choice, else the system. It
    // swallows a browser refusing storage: that is not a reason to fail the
    // error page.
    if (prefersDark()) document.documentElement.classList.add("dark");
  }, []);

  const reference = useErrorReference("global", error);

  const messages = [
    { locale: "en", dir: "ltr", ...words.en },
    { locale: "fa", dir: "rtl", ...words.fa },
  ] as const;

  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <body className="bg-background text-foreground">
        {/*
          Both of these are the first children of `<body>` and not an explicit
          `<head>`, which the root layout's own comment already warned about —
          *"the App Router builds the head itself, and a `<head>` element here
          breaks server rendering outright"*. Written that way first, and the
          symptom was worth keeping: the page rendered, the script was in the
          document, `localStorage.theme` said `dark`, and `<html>` had no class
          at all. React hoists a `<title>` from anywhere in the tree, which is
          what Next's docs point at for a file that cannot export `metadata`.
        */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <title>{words.en.title}</title>
        <main className="mx-auto flex min-h-screen max-w-prose flex-col items-center justify-center gap-8 p-6 text-center">
          {messages.map((message) => (
            <div key={message.locale} lang={message.locale} dir={message.dir} className="space-y-2">
              <h1 className="text-title-sm text-foreground font-semibold">{message.title}</h1>
              <p className="text-foreground-muted text-sm">{message.body}</p>
            </div>
          ))}

          {/* `dir="ltr"` on the reading itself: a reference is a Latin run, and
              a bidi reorder inside a right-to-left line moves its characters. */}
          <p className="text-foreground-subtle text-theme-xs" dir="ltr">
            {words.en.reference}: <code className="font-mono">{reference}</code>
          </p>

          <Button onClick={() => retry()} variant="outline">
            {words.en.retry} · {words.fa.retry}
          </Button>
        </main>
      </body>
    </html>
  );
}
