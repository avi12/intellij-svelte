import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { withBuildLock } from "#src/dev/reload/build-lock.js";

// Builds dist/: tsrs emits the modules and their declarations, the .svelte
// components ship as source (the consumer's build compiles them), and the
// #src/ alias, which only this repository resolves, becomes a relative path.
// It is built beside dist/ and swapped in at the end, under the build lock, so a running
// `intellij-svelte dev` that links this folder never reads a half-written dist/.

const SOURCE = "src";
const OUTPUT = "dist";
const STAGING = "dist-next";
const REPLACED = "dist-old";
const BUILD_LOCK = ".build-lock";
const ALIAS = /(["'])#src\/([^"']+)\1/gu;
/** The declarations a plugin reads with the package, and those of whole kinds of files, which no module can hold. */
const LANGUAGE_TYPES = "polyfills/globals.d.ts";
const TEXT_TYPES = "./text-files.ambient.d.ts";
// A sibling repository's package that npm does not have: its build ships inside dist/, so the tarball installs alone
const VENDORED = "pade-ide-bridge";
const VENDORED_FOLDER = `vendor/${VENDORED}`;
const VENDORED_IMPORT = new RegExp(`(["'])${VENDORED}\\1`, "gu");
const VENDORED_FILES = "**/*.{js,d.ts}";
const VENDORED_TESTS = /\.test\./u;
const REWRITTEN = "**/*.{js,d.ts,svelte}";
// Components, and the declarations of modules that no source is behind, which tsrs copies none of
const SHIPPED_SOURCE = "**/*.{svelte,ambient.d.ts}";
const NOT_SHIPPED = /[/\\]fixtures[/\\]/u;

function relativeSpecifier({ file, target }: { file: string; target: string }) {
  const relative = path.relative(path.dirname(file), path.join(STAGING, target)).replaceAll(path.sep, "/");
  return relative.startsWith(".") ? relative : `./${relative}`;
}

/** An old dist/ that something still holds stays for a later build: it never fails one. */
function removeReplaced() {
  try {
    rmSync(REPLACED, {
      recursive: true,
      force: true
    });
  } catch {
    console.warn(`${REPLACED}/ is still in use; a later build removes it`);
  }
}

function compile() {
  rmSync(STAGING, {
    recursive: true,
    force: true
  });

  execFileSync(process.execPath, ["node_modules/tsrs/bin/tsrs", "-p", "tsconfig.build.json", "--outDir", STAGING], {
    stdio: "inherit"
  });
  for (const component of globSync(SHIPPED_SOURCE, { cwd: SOURCE })) {
    if (!NOT_SHIPPED.test(component)) {
      cpSync(path.join(SOURCE, component), path.join(STAGING, component));
    }
  }

  const languageTypes = path.join(STAGING, LANGUAGE_TYPES);
  writeFileSync(languageTypes, `/// <reference path="${TEXT_TYPES}" />\n${readFileSync(languageTypes, "utf8")}`);

  const vendored = path.join("node_modules", VENDORED, "dist");
  for (const file of globSync(VENDORED_FILES, { cwd: vendored })) {
    if (!VENDORED_TESTS.test(file)) {
      cpSync(path.join(vendored, file), path.join(STAGING, VENDORED_FOLDER, file));
    }
  }

  for (const name of globSync(REWRITTEN, { cwd: STAGING })) {
    const file = path.join(STAGING, name);
    const source = readFileSync(file, "utf8");
    function specifier({ quote, target }: { quote: string; target: string }) {
      return `${quote}${relativeSpecifier({
        file,
        target
      })}${quote}`;
    }

    const rewritten = source
      .replaceAll(ALIAS, (_match, quote: string, target: string) =>
        specifier({
          quote,
          target
        })
      )
      .replaceAll(VENDORED_IMPORT, (_match, quote: string) =>
        specifier({
          quote,
          target: `${VENDORED_FOLDER}/index.js`
        })
      );
    if (rewritten !== source) {
      writeFileSync(file, rewritten);
    }
  }
}

/** Replaces only the files that differ, each in one step, so a reader sees a whole file, old or new. */
function copyChanged() {
  for (const name of globSync("**/*", { cwd: STAGING })) {
    const from = path.join(STAGING, name);
    const to = path.join(OUTPUT, name);
    const isUnchanged = statSync(from).isDirectory() || (existsSync(to) && readFileSync(from).equals(readFileSync(to)));
    if (isUnchanged) {
      continue;
    }

    mkdirSync(path.dirname(to), { recursive: true });
    copyFileSync(from, `${to}.next`);
    renameSync(`${to}.next`, to);
  }
}

/** Brings dist/ up to date file by file, for when the folder itself cannot be renamed. */
function copyOver() {
  const isOutputMissing = existsSync(REPLACED) && !existsSync(OUTPUT);
  if (isOutputMissing) {
    renameSync(REPLACED, OUTPUT);
  }

  copyChanged();
  const made = new Set(globSync("**/*", { cwd: STAGING }));
  for (const name of globSync("**/*", { cwd: OUTPUT })) {
    if (!made.has(name)) {
      rmSync(path.join(OUTPUT, name), {
        recursive: true,
        force: true
      });
    }
  }

  rmSync(STAGING, {
    recursive: true,
    force: true
  });
}

function swapIn() {
  removeReplaced();
  try {
    if (existsSync(OUTPUT)) {
      renameSync(OUTPUT, REPLACED);
    }

    renameSync(STAGING, OUTPUT);
  } catch {
    // On Windows a folder a running process watches cannot be renamed: the finished files are copied over it instead,
    // which takes a moment, and the files the build no longer makes are removed.
    copyOver();
  }

  // Only the renames may fall back to copying: after a swap there is no staging folder left to copy from
  removeReplaced();
}

// Every path here is the package's own, and `dev` runs this from the plugin's folder
process.chdir(fileURLToPath(new URL("../..", import.meta.url)));

await withBuildLock({
  lock: BUILD_LOCK,
  work() {
    compile();
    swapIn();
  }
});
