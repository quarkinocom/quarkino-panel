/**
 * The chart library, which draws nothing in jsdom.
 *
 * It reads a global it only sets on a real page and then measures its own SVG,
 * and jsdom has neither. It arrives in a chunk of its own, so whether it failed
 * a test depended on how long that test stayed open. What a chart draws is
 * checked in a browser; its title, its words and the table beside it are not lost.
 */
import { registerHooks } from "node:module";

registerHooks({
  resolve: (specifier, context, next) =>
    next(
      specifier === "react-apexcharts" ? new URL("./no-chart.ts", import.meta.url).href : specifier,
      context,
    ),
});
