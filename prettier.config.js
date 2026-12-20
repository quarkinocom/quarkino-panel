/**
 * Formatting is mechanical here so that review is not.
 *
 * This config existed before the plugin did — it named
 * `prettier-plugin-tailwindcss` while neither the plugin nor prettier itself
 * was installed, so `npx prettier` failed outright and the only thing that ran
 * was `--no-config`, which silently dropped the class sorting the file was
 * there to provide.
 *
 * Two settings, both deliberate:
 *
 * - **The plugin sorts Tailwind classes.** In a base whose whole argument is a
 *   token layer, a canonical class order is what makes "is this class already
 *   in this string?" answerable by looking rather than by reading.
 *
 *   Sorting is not free of risk: `cn()` resolves a conflict between two classes
 *   by *order within the string*, so a sort that moves one past the other
 *   changes what renders. Before adopting it, all 424 class strings the plugin
 *   reorders were run through `cn()` before and after; none produced a
 *   different result. Worth re-checking if that ever seems to have changed.
 *
 * - **printWidth 100**, because that is what this repo is already written to —
 *   the 95th percentile line is 86 characters. Prettier's default of 80 would
 *   have exploded every JSX element with four attributes onto five lines, which
 *   is churn that buys nothing.
 */
module.exports = {
  plugins: ["prettier-plugin-tailwindcss"],
  printWidth: 100,
};
