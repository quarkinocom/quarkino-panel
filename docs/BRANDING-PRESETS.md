# Three brand presets, measured

Anyone choosing a look should be able to start from a picture rather than from an empty file.
These are three looks, each written as the payload `BRANDING_CONFIG_URL` serves. None of them is
base behaviour. The base ships none and applies none. Copy one into whatever answers
`BRANDING_CONFIG_URL` and change it from there. That can be a backend's branding endpoint, or
any static JSON file the panel's server can fetch.

Every figure below was measured by running the payload through the panel's own
`brandingToCss` in `src/lib/branding/tokens.ts`. They are not eyeballed swatches, and
`tests/lib/branding-presets.test.ts` re-measures them on every `npm test`. If the derivation
changes, this page fails the build rather than going quietly out of date.

## What a preset can say, and what the panel says back

A payload sets **one colour** and, optionally, **the corner roles**. It does not set
the hover, the ink on the brand, the subtle fill or the strong accent. The panel derives
those, and that is the point of starting from here:

- **The ink is chosen, not assumed.** `--app-on-primary` is white or near-black, whichever
  reads on the colour sent. A light brand gets dark text on its buttons without anybody
  asking.
- **The hover is found, not stepped.** It is the smallest move from the brand that is still
  distinguishable (1.34:1, the base's own pair). It is searched in both directions, and it
  must still carry the same ink at 4.5:1.
- **The strong accent is per theme.** It is the brand's own colour where that already reads
  as text, and a shifted one where it does not.

The source these came from shipped the same three colours with white labels at **2.61:1**
(lapis), **2.74:1** (pomegranate) and **2.91:1** (paper). Here the same families, sent through
the same derivation, all clear AA.

## Lapis

A deep blue, and a harder corner language: every role one step tighter than the base.

```json
{
  "palette": { "primary": "#26619c" },
  "radius": { "mark": "2px", "control": "4px", "panel": "6px", "surface": "10px" }
}
```

measured: ink `#ffffff`, on primary 6.42:1, on hover `#4779ab` 4.57:1

The corners keep the concentric rule the base's roles were chosen by: a tray's 2px of padding
around a `control` is a `panel` (2 + 4 = 6), and a `surface`'s 6px of padding around a flush row
is an `item` (10 − 6 = 4). `item` is not named here, so it follows `control`, and `dialog`
follows `surface`.

## Pomegranate

A red that is a brand rather than a warning, and softer corners.

```json
{
  "palette": { "primary": "#c0263d" },
  "radius": { "mark": "3px", "control": "8px", "panel": "10px", "surface": "14px" }
}
```

measured: ink `#ffffff`, on primary 5.86:1, on hover `#9a1e31` 8.06:1

A red primary sits beside the danger role, so read it against `StatusChip`'s danger tone and a
`ConfirmDialog`'s destructive button before adopting it. The panel keeps them apart by shape as
well as colour: danger always carries its glyph. It cannot make two reds mean different things
by itself.

## Turquoise

Firuze, a light teal, and the case the ink rule exists for. **The ink flips to near-black**,
because white on this colour is 3.29:1. The base's corners are kept, since `radius` is optional.

```json
{
  "palette": { "primary": "#1a9e98" }
}
```

measured: ink `#0c111d`, on primary 5.74:1, on hover `#53b6b2` 7.81:1

The hover moves *lighter*, away from the dark ink, because away from the ink is the direction
that can only help the reading.

## Tinted neutrals — decided: at build time, not at runtime

A distinctive look is often carried less by its accents than by its **greys**: warm browns
under one theme, indigo greys under another. A branding payload here cannot express that. The decision
is to keep it that way, and here is how to do it instead.

**Tint the neutrals in the stylesheet.** The whole neutral tier (background,
surfaces, borders, the three foregrounds) resolves through `--color-gray-*` in
`src/app/globals.css`, one ramp declared once. Replace that ramp with a tinted one,
and every surface in the panel follows. Then run `UPDATE_SNAPSHOTS=1 npm test`, and
`tests/design-system/tokens.test.ts` measures every text-on-surface pair in both themes and
fails on the first that drops under AA. A tinted grey is most likely to fail exactly there: a
warm `foreground-subtle` on a warm `surface-sunken` loses contrast that the neutral pair had.

**A runtime payload does not tint neutrals, for three reasons:**

1. **It cannot be measured where it lands.** An accent is one colour against two grounds. A
   neutral ramp is roughly twenty pairs per theme. A config request cannot re-measure all of
   them, so it would ship whatever it was sent.
2. **When a pair fails, there is nothing to correct.** For the accent the panel keeps the
   brand colour and derives the parts around it. With neutrals, the colour *is* the part
   around everything else. Correcting a failing pair means moving the colours the payload asked
   for, which is the one thing the payload exists to set.
3. **Dark is not the light ramp inverted.** A tint that reads warm on white reads muddy on
   near-black. A payload would need two ramps, one per theme, and would have to know that
   themes exist. `primarySubtle` was refused for the same reason (see
   `src/lib/branding/validate.ts`).

So a tinted neutral is a build-time decision, made in the one file whose every pair is
measured. A brand accent is a runtime decision, because the panel can measure and correct it
on the way in.
