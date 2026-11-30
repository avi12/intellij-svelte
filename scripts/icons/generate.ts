import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { renderIconNames } from "#src/icons/render-icon-names.js";
import { IDE_HOME_VARIABLE, loadCachedIconNames, loadIconNames } from "#src/metadata/loader.js";

// Writes the icon names a component's `icon` prop accepts, from the IDE's own catalogue:
//   bun run gen:icons --ide <IDE folder>   regenerate for that IDE's build
//   bun run gen:icons --check              fail when the file is not what the catalogue gives
// Without --ide the catalogue is the cached one of the build the file was generated from.

const OUTPUT = "src/icons/generated/icon-names.ts";
const BUILD_IN_HEADER = /catalogue of (\S+)\. Do not edit/u;

function generatedBuild() {
  return existsSync(OUTPUT) ? BUILD_IN_HEADER.exec(readFileSync(OUTPUT, "utf8"))?.[1] : undefined;
}

async function namesFor(ide: string | undefined) {
  const ideHome = ide ?? process.env[IDE_HOME_VARIABLE];
  if (ideHome !== undefined) {
    return loadIconNames({ ideHome });
  }

  const build = generatedBuild();
  const names = build === undefined ? undefined : loadCachedIconNames(build);
  if (build === undefined || names === undefined) {
    throw new Error(
      `No icon catalogue${build === undefined ? "" : ` of ${build}`} in the cache: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`
    );
  }

  return names;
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
const ideHome = values.ide ?? process.env[IDE_HOME_VARIABLE];
const build = ideHome === undefined ? generatedBuild() : readFileSync(path.join(ideHome, "build.txt"), "utf8").trim();
const expected = renderIconNames({
  build: build ?? "unknown",
  names: await namesFor(values.ide)
});
if (!values.check) {
  mkdirSync(path.dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, expected);
  console.log(`wrote ${OUTPUT}`);
} else if (!existsSync(OUTPUT) || readFileSync(OUTPUT, "utf8") !== expected) {
  console.error(`${OUTPUT} is not what the icon catalogue gives: run bun run gen:icons`);
  process.exitCode = 1;
} else {
  console.log(`${OUTPUT} is up to date`);
}
