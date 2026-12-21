/**
 * Keeps ApexCharts out of a DOM test, by importing this before the screen.
 *
 * It measures and draws SVG that jsdom does not have, and throws after the test
 * that loaded it has moved on. What a chart draws is checked in a browser; the
 * figures it says in words are in the page around it.
 */
import module from "node:module";

const NOTHING = "data:text/javascript,export default function NoChart() { return null; }";

/** Node 24 has it, and the types this repository is held to are older. */
const { registerHooks } = module as unknown as {
  registerHooks: (hooks: { resolve: module.ResolveHook }) => void;
};

registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "react-apexcharts"
      ? { url: NOTHING, format: "module", shortCircuit: true }
      : next(specifier, context),
});
