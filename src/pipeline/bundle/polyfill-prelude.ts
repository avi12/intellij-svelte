import { build } from "vite";
import type { Plugin } from "vite";

import { polyfills } from "#src/polyfills/table.js";

const ENTRY = "intellij-svelte:polyfill-prelude";
const RESOLVED_ENTRY = `\0${ENTRY}`;

/**
 * What goes before a bundle: the methods of the finished language that it names and that a Node the plugin may run on
 * lacks. It reads the bundle rather than the sources, so what was shaken out asks for nothing and a dependency counts,
 * and it is a script of its own, so the methods are there before the first module runs.
 *
 * @param options - The bundle's code, and whether it is minified.
 * @returns JavaScript to put first, or nothing for a bundle that names none of them.
 * @example
 *   const code = `${await polyfillPrelude({ code: bundle, isMinified: true })}\n${bundle}`;
 */
export async function polyfillPrelude({ code, isMinified }: { code: string; isMinified: boolean }) {
  const needed = polyfills().filter(({ use }) => use.test(code));
  if (needed.length === 0) {
    return "";
  }

  const source = needed
    .flatMap(({ file, name }) => [
      `import { ${name} } from ${JSON.stringify(file.replaceAll("\\", "/"))};`,
      `${name}();`
    ])
    .join("\n");
  const entry: Plugin = {
    name: ENTRY,
    resolveId: id => (id === ENTRY ? RESOLVED_ENTRY : null),
    load: id => (id === RESOLVED_ENTRY ? source : null)
  };
  const built = await build({
    configFile: false,
    logLevel: "warn",
    plugins: [entry],
    build: {
      write: false,
      minify: isMinified,
      target: "node24",
      modulePreload: false,
      rollupOptions: {
        input: ENTRY,
        output: {
          format: "iife"
        }
      }
    }
  });
  return [built]
    .flat()
    .flatMap(result => ("output" in result ? result.output : []))
    .map(output => (output.type === "chunk" ? output.code.trim() : ""))
    .join("\n");
}
