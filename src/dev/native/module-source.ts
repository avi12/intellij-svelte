// What the compiler answers for each kind of file the server cannot read itself.

import path from "node:path";

import { z } from "zod";

import { stylesheetModule } from "#src/css/stylesheet/module.js";
import { namedExportLines } from "#src/lib/named-exports.js";
import { isTemplateModule } from "#src/pipeline/kinds/project/template.js";
import { assetModule } from "#src/vite/asset-imports.js";
import { compileSvelte, isStylesheetFile, isSvelteFile, type SvelteCompiler } from "#src/vite/compile.js";

const JSON_EXTENSION = ".json";
// A stylesheet registers itself again under its file's name, which restyles what is on screen. Without accepting its
// own update it would pass to whatever imports it, and a component imported again starts over, losing what was typed.
const ACCEPT_OWN_UPDATE = "import.meta.hot?.accept();\n";
// What Svelte's compiler ends a component with: each version is wrapped anew, and the old one's wrapper is told of the new
const SVELTE_HOT_BLOCK =
  /if \(import\.meta\.hot\) \{\s+([\w$]+) = \$\.hmr\(\1\);\s+import\.meta\.hot\.accept\(\(module\) => \{\s+\1\[\$\.HMR\]\.update\(module\.default\);\s+\}\);\s+\}/u;

/**
 * Keeps one wrapper per component for as long as it is loaded. Svelte's wrapper redraws only what it drew itself, so a
 * parent imported again would take the child's newest wrapper, and later edits of the child, told to the first one,
 * would never reach what is on screen. The lines stay as many as before, which keeps the source map true.
 *
 * @param code - The compiled component.
 * @returns The component, every version of which exports the first wrapper and hands it the new function.
 */
function keepOneWrapper(code: string) {
  return code.replace(SVELTE_HOT_BLOCK, (block, name: string) => {
    const lines = [
      "if (import.meta.hot) {",
      `  const made = $.hmr(${name});`,
      `  ${name} = import.meta.hot.data.component ??= made;`,
      `  if (${name} !== made) ${name}[$.HMR].update(made);`,
      "  import.meta.hot.accept();",
      "}"
    ];
    const missing = block.split("\n").length - lines.length;
    return `${lines.join("\n")}${"\n".repeat(Math.max(missing, 0))}`;
  });
}

/** The component with no update of its own, its lines as many as before. */
function dropOwnUpdate(code: string) {
  return code.replace(SVELTE_HOT_BLOCK, block => "\n".repeat(block.split("\n").length - 1));
}

const objectSchema = z.record(z.string(), z.unknown());

/**
 * The module a JSON file's import runs: its value as the default export, and a named export per key that can be one.
 *
 * @param source - The file's text.
 * @returns ESM JavaScript.
 * @throws {Error} When the text is not JSON.
 * @example
 *   jsonModule('{ "title": "a" }');
 */
export function jsonModule(source: string) {
  const value: unknown = JSON.parse(source);
  const object = objectSchema.safeParse(value);
  return [
    `const data = ${JSON.stringify(value)};`,
    "export default data;",
    ...namedExportLines({
      holder: "data",
      keys: object.success ? Object.keys(object.data) : []
    })
  ].join("\n");
}

/**
 * The JavaScript an import of a file runs: a compiled component or rune module, a stylesheet that registers
 * itself, an asset's path, or a JSON file's value.
 *
 * @param options - The file's path with forward slashes, its text, the project folder and the project's compiler.
 * @returns ESM JavaScript.
 * @throws {Error} When the file does not compile, or is of a kind that cannot be imported.
 * @example
 *   moduleSource({ id: "C:/todo/shared.css", source, root: "C:/todo", compiler });
 */
export function moduleSource({
  id,
  source,
  root,
  compiler
}: {
  id: string;
  source: string;
  root: string;
  compiler: SvelteCompiler;
}) {
  if (isSvelteFile(id)) {
    const compiled = compileSvelte({
      filename: id,
      source,
      isDevelopment: true,
      hasSourceMap: true,
      onWarning: message => console.warn(message),
      compiler
    });
    // A template accepts no update of its own, so its edit runs the plugin again, in the same process
    return isTemplateModule(id) ? dropOwnUpdate(compiled) : keepOneWrapper(compiled);
  }

  if (isStylesheetFile(id)) {
    const { code, warnings } = stylesheetModule({
      file: id,
      css: source
    });
    for (const warning of warnings) {
      console.warn(warning);
    }

    return `${code}${ACCEPT_OWN_UPDATE}`;
  }

  const asset = assetModule({
    id,
    root,
    isBuild: false
  });
  if (asset !== undefined) {
    return asset;
  }

  if (path.posix.extname(id) === JSON_EXTENSION) {
    return jsonModule(source);
  }

  throw new Error(`${id} cannot be imported: move it under assets/ to import its path`);
}
