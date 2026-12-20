/**
 * Hands this response's nonce to the libraries that inject a `<style>` from
 * JavaScript and look for it in a global.
 *
 * - **ApexCharts** reads `window.Apex` as defaults for every chart, so
 *   `chart.nonce` set here reaches `ChartCanvas` *and* any chart a fork writes
 *   against ApexCharts directly — the demo has five — without each one having
 *   to remember.
 * - **Radix's scroll lock** (`react-style-singleton`, through `get-nonce`)
 *   falls back to `__webpack_nonce__`. Turbopack leaves that name as a plain
 *   global lookup, which was checked in the built chunk rather than assumed.
 *
 * It reads `document.currentScript.nonce`, so the value never appears in the
 * script's text, and it runs as the root layout's first script, before any
 * bundle that could create a chart or open a dialog.
 */
export const NONCE_BOOTSTRAP_SCRIPT =
  "(function(){var s=document.currentScript,n=s&&s.nonce;if(!n)return;" +
  "window.__webpack_nonce__=n;var a=window.Apex=window.Apex||{};" +
  "a.chart=Object.assign({},a.chart,{nonce:n});})();";
