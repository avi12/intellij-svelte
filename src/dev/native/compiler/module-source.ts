// What the compiler answers for each kind of file the server cannot read itself.

import { createHash } from "node:crypto";
import path from "node:path";

import { stylesheetModule } from "#src/css/stylesheet/module.js";
import { keepComponentState } from "#src/dev/state/compile.js";
import { isTemplateModule } from "#src/pipeline/kinds/project/template.js";
import { assetModule } from "#src/vite/asset-imports.js";
import { compileSvelte, isStylesheetFile, isSvelteFile, type SvelteCompiler } from "#src/vite/compile.js";

import { heldImports } from "./held-imports.ts";
import { jsonModule } from "./json-module.ts";
import { keepModuleState, rebindImports, REDRAW } from "./rebind.ts";

const JSON_EXTENSION = ".json";
const RUNE_MODULE = /\.svelte\.[jt]s$/u;
// A stylesheet registers itself again under its file's name, which restyles what is on screen. Without accepting its
// own update it would pass to whatever imports it, and a component imported again starts over, losing what was typed.
const ACCEPT_OWN_UPDATE = "import.meta.hot?.accept();\n";
// What Svelte's compiler ends a component with: each version is wrapped anew, and the old one's wrapper is told of the new
const SVELTE_HOT_BLOCK =
  /if \(import\.meta\.hot\) \{\s+([\w$]+) = \$\.hmr\(\1\);\s+import\.meta\.hot\.accept\(\(module\) => \{\s+\1\[\$\.HMR\]\.update\(module\.default\);\s+\}\);\s+\}/u;

const IMPORT_CLAUSE = /^import\s+([^"';]+?)\s+from\s/gmu;

/** The local names a module's imports bind. */
function importedNames(code: string) {
  return [...code.matchAll(IMPORT_CLAUSE)].flatMap(([, clause = ""]) =>
    clause
      .replaceAll(/[{}]/gu, "")
      .split(",")
      .map(part => part.trim().split(/\s+/u).at(-1) ?? "")
      .filter(name => name !== "")
  );
}

/**
 * Keeps one wrapper per component for as long as it is loaded. Svelte's wrapper redraws only what it drew itself, so a
 * parent imported again would take the child's newest wrapper, and later edits of the child, told to the first one,
 * would never reach what is on screen. The component is drawn again only when its code or a component it imports changed:
 * after an edit of its `<style>` alone, the new stylesheet registers and what was typed or counted stays. The lines
 * stay no more than before, which keeps the source map true.
 *
 * @param code - The compiled component.
 * @param held - The imports its script reads as it starts, which draw it again when their module changes.
 * @returns The component, every version of which exports the first wrapper and hands it a changed function.
 */
function keepOneWrapper({ compiled, held }: { compiled: string; held: ReadonlySet<string> }) {
  const { code, names, statements } = rebindImports({
    code: compiled,
    held
  });
  return code.replace(SVELTE_HOT_BLOCK, (block, name: string, offset: number) => {
    // The compiled text, not the rebound one: what is rebound never draws the component again
    const script = compiled.slice(0, compiled.indexOf("if (import.meta.hot) {"));
    const shape = createHash("sha1").update(script).digest("hex");
    const kept = importedNames(code.slice(0, offset)).filter(local => !names.has(local) && !local.startsWith("$$"));
    const used = `["${shape}", ${[...kept, ...[...names].filter(local => held.has(local))].join(", ")}]`;
    const lines = [
      "if (import.meta.hot) {",
      `  const $$made = $.hmr(${name}), $$data = import.meta.hot.data, $$used = ${used}, $$previous = $$data.used ?? [];`,
      `  const $$isSame = $$used.length === $$previous.length && $$used.every(($$value, $$i) => $$value === $$previous[$$i]);`,
      `  $$data.used = $$used; ${name} = $$data.component ??= $$made; if (${name} === $$made) $$data.drawn = $$made;`,
      `  if (${name} !== $$made && (!$$isSame || ${name}[$.HMR].isBroken)) { ${name}[$.HMR].update($$made); $$data.drawn = $$made; }`,
      "  import.meta.hot.accept();",
      // A function the wrapper has not drawn, around the newest version's, so that it draws again
      `  $$data.made = $$made; const ${REDRAW} = () => { const $$latest = $$data.made; $$data.drawn = $$latest; ${name}[$.HMR].update({ [$.HMR]: { fn: (...$$parameters) => $$latest[$.HMR].fn(...$$parameters) } }); };`,
      ...statements,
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

/**
 * The JavaScript an import of a file runs: a compiled component or rune module, a stylesheet that registers
 * itself, an asset's path, or a JSON file's value.
 *
 * @param options - The file's path with forward slashes, its text, the project folder, the project's compiler, and
 *   what its Svelte config gave a preprocessed component, whose text `source` then is.
 * @returns ESM JavaScript.
 * @throws {Error} When the file does not compile, or is of a kind that cannot be imported.
 * @example
 *   moduleSource({ id: "C:/todo/shared.css", source, root: "C:/todo", compiler });
 */
export function moduleSource({
  id,
  source,
  root,
  compiler,
  compilerOptions,
  sourcemap
}: {
  id: string;
  source: string;
  root: string;
  compiler: SvelteCompiler;
  compilerOptions?: Readonly<Record<string, unknown>> | undefined;
  sourcemap?: object | undefined;
}) {
  if (isSvelteFile(id)) {
    const compiled = compileSvelte({
      filename: id,
      source,
      isDevelopment: true,
      hasSourceMap: true,
      onWarning: message => console.warn(message),
      compiler,
      compilerOptions,
      sourcemap
    });
    if (RUNE_MODULE.test(id)) {
      return keepModuleState(compiled);
    }

    // A template accepts no update of its own, so its edit runs the plugin again, in the same process
    if (isTemplateModule(id)) {
      return dropOwnUpdate(compiled);
    }

    // The `<script module>` state is kept as a rune module's is, an instance's through its redraw
    const wrapped = keepOneWrapper({
      compiled,
      held: heldImports({
        source,
        compiler
      })
    });
    return keepComponentState({
      code: keepModuleState(wrapped),
      file: id
    });
  }

  if (isStylesheetFile(id)) {
    const { code, warnings } = stylesheetModule({
      file: id,
      css: source,
      isDevelopment: true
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
