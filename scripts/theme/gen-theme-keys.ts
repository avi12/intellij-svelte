import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { renderGeneratedThemeKeys } from "#src/theme/generate.js";
import { loadCachedThemeKeys, loadThemeKeys } from "#src/theme/theme-keys-source.js";

// Writes the typings a theme is written against, from the files the IDE ships:
//   bun run gen:theme --ide <IDE folder>   regenerate for that IDE's build
//   bun run gen:theme --check              fail when the file is not what the cached keys give
// The keys of an IDE are cached per build in ~/.intellij-svelte/themes.

const OUTPUT = "src/theme/generated/theme-keys.ts";
const IDE_HOME_VARIABLE = "INTELLIJ_SVELTE_IDE_HOME";
const BUILD_IN_HEADER = /theme keys of (\S+)\. Do not edit/u;

function generatedBuild() {
  return existsSync(OUTPUT) ? BUILD_IN_HEADER.exec(readFileSync(OUTPUT, "utf8"))?.[1] : undefined;
}

function keysFor(ide: string | undefined) {
  const ideHome = ide ?? process.env[IDE_HOME_VARIABLE];
  if (ideHome !== undefined) {
    return loadThemeKeys({ ideHome });
  }

  const build = generatedBuild();
  const keys = build === undefined ? undefined : loadCachedThemeKeys(build);
  if (keys === undefined) {
    throw new Error(
      `No theme keys${build === undefined ? "" : ` of ${build}`} in the cache: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`
    );
  }

  return keys;
}

const { values } = parseArgs({
  // bun run hands the separator over with the arguments after it
  args: process.argv.slice(2).filter(argument => argument !== "--"),
  options: {
    ide: {
      type: "string"
    },
    check: {
      type: "boolean",
      default: false
    }
  }
});
const expected = renderGeneratedThemeKeys(keysFor(values.ide));
if (values.check) {
  const isCurrent = existsSync(OUTPUT) && readFileSync(OUTPUT, "utf8") === expected;
  if (!isCurrent) {
    throw new Error(`${OUTPUT} is not what the theme keys give: run bun run gen:theme`);
  }
} else {
  mkdirSync(path.dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, expected);
}
