import { execFileSync } from "node:child_process";
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

import { renderClassMap } from "#src/bridge/generate/class-map.js";
import { CURATED_SELECTION } from "#src/bridge/generate/curated.js";
import { generateBridge } from "#src/bridge/generate/render/render-project.js";
import { IDE_HOME_VARIABLE, loadCachedModel, loadModel } from "#src/metadata/loader.js";

// Writes the typed bridge's generated modules from the metadata model:
//   bun run gen:bridge --ide <IDE folder>   regenerate for that IDE's build
//   bun run gen:bridge --check              fail when the files are not what the model gives
// Without --ide the model is the cached one of the build the files were generated from.

const OUTPUT = "src/bridge/generated";
const BARREL = path.join(OUTPUT, "index.ts");
const CLASS_MAP = "classes.ts";
const BUILD_IN_HEADER = /metadata model of (\S+)\. Do not edit/u;

function generatedBuild() {
  return existsSync(BARREL) ? BUILD_IN_HEADER.exec(readFileSync(BARREL, "utf8"))?.[1] : undefined;
}

async function modelFor(ide: string | undefined) {
  const ideHome = ide ?? process.env[IDE_HOME_VARIABLE];
  if (ideHome !== undefined) {
    return loadModel({ ideHome });
  }

  const build = generatedBuild();
  const model = build === undefined ? undefined : loadCachedModel(build);
  if (model === undefined) {
    throw new Error(
      `No metadata model${build === undefined ? "" : ` of ${build}`} in the cache: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`
    );
  }

  return model;
}

function writeTree({ files, folder }: { files: ReadonlyMap<string, string>; folder: string }) {
  for (const [relative, text] of files) {
    const file = path.join(folder, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }

  // The modules are written the way the repository's formatter writes them, so the check compares like with like.
  execFileSync(process.execPath, ["node_modules/oxfmt/bin/oxfmt", "--config", ".oxfmtrc.json", folder], {
    stdio: "ignore"
  });
}

function readTree(folder: string) {
  return new Map(
    globSync("**/*.ts", { cwd: folder }).map(relative => [
      relative.replaceAll(path.sep, "/"),
      readFileSync(path.join(folder, relative), "utf8")
    ])
  );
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
const model = await modelFor(values.ide);
const generated = generateBridge({
  model,
  selection: CURATED_SELECTION
});
const classMap = renderClassMap({
  classes: generated.covered,
  build: model.build
});
const scratch = mkdtempSync(path.join(tmpdir(), "gen-bridge-"));
try {
  writeTree({
    files: new Map([...generated.files, [CLASS_MAP, classMap]]),
    folder: scratch
  });
  const expected = readTree(scratch);
  if (values.check) {
    const actual = existsSync(OUTPUT) ? readTree(OUTPUT) : new Map<string, string>();
    const isSame = actual.size === expected.size && [...expected].every(([file, text]) => actual.get(file) === text);
    if (!isSame) {
      console.error(`${OUTPUT} is not what the metadata model gives: run bun run gen:bridge`);
      process.exitCode = 1;
    } else {
      console.log(`${OUTPUT} is up to date (${expected.size} modules)`);
    }
  } else {
    rmSync(OUTPUT, {
      recursive: true,
      force: true
    });
    writeTree({
      files: expected,
      folder: OUTPUT
    });
    console.log(
      `wrote ${expected.size} modules to ${OUTPUT}: ${generated.classCount} classes, ${generated.memberCount} members` +
        (generated.shadowed.length > 0
          ? `; ${generated.shadowed.length} share a simple name and are not in index.ts`
          : "")
    );
  }
} finally {
  rmSync(scratch, {
    recursive: true,
    force: true
  });
}
