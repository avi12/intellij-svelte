// An installed package, laid out as a package manager does it, runs the plugin from source on the platform package's
// `svelte-hot` and swaps an edit into the running process: nothing is built and nothing restarts.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

import { Binary, WORKSPACE } from "#src/dev/native/processes/binary.js";
import { PLATFORM_PACKAGE_FOLDER, platformPackageName } from "#src/native-addon/building/prebuilt.js";
import { executableName, hostTarget } from "#src/native-addon/platform.js";

// The one shipped source `dist` imports: the Svelte settings the dev servers share
const SHARED_SCRIPTS = "tooling/crates/web-hot/browser";
const DEPENDENCIES = ["acorn", "es-module-lexer", "magic-string", "svelte", "vite", "zod"];
const WAIT_MILLISECONDS = 100;
const WAIT_ATTEMPTS = 200;

const server = executableName({ name: Binary.PLUGIN });
const built = path.join(WORKSPACE, "target", "release", server);
const dist = path.join(WORKSPACE, "dist");
const isBuilt = existsSync(built) && existsSync(dist);

async function until({ file, text }: { file: string; text: string }) {
  for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt += 1) {
    if (readFileSync(file, "utf8").includes(text)) {
      return;
    }

    await delay(WAIT_MILLISECONDS);
  }

  assert.fail(`${file} never held ${text}`);
}

function install(project: string) {
  const modules = path.join(project, "node_modules");
  const installed = path.join(modules, "intellij-svelte");
  const programs = path.join(modules, platformPackageName(hostTarget()), PLATFORM_PACKAGE_FOLDER);
  mkdirSync(programs, { recursive: true });
  writeFileSync(path.join(programs, "..", "package.json"), "{}");
  copyFileSync(built, path.join(programs, server));
  cpSync(dist, path.join(installed, "dist"), { recursive: true });
  cpSync(path.join(WORKSPACE, SHARED_SCRIPTS), path.join(installed, SHARED_SCRIPTS), { recursive: true });
  copyFileSync(path.join(WORKSPACE, "package.json"), path.join(installed, "package.json"));
  for (const name of DEPENDENCIES) {
    symlinkSync(path.join(WORKSPACE, "node_modules", name), path.join(modules, name), "junction");
  }

  return installed;
}

const skip = isBuilt ? false : "needs `bun run build` and `cargo build --release`";
test("an installed package swaps an edit into the running plugin", { skip }, async context => {
  const project = mkdtempSync(path.join(tmpdir(), "installed-dev-"));
  const installed = install(project);
  const log = path.join(project, "runs.log");
  const value = path.join(project, "value.ts");
  const entry = path.join(project, "entry.ts");
  const main = path.join(project, "main.mjs");
  writeFileSync(log, "");
  writeFileSync(value, 'export const value = "first";\n');
  writeFileSync(
    entry,
    `import { appendFileSync } from "node:fs";
import { value } from "./value.ts";
appendFileSync(${JSON.stringify(log)}, value + " " + process.pid + "\\n");
`
  );
  const host = pathToFileURL(path.join(installed, "dist/dev/native/host.js")).href;
  const options = {
    root: project,
    entryFile: entry,
    ignoredFolders: []
  };
  writeFileSync(
    main,
    `import { startDevelopmentServer } from ${JSON.stringify(host)};
await startDevelopmentServer(${JSON.stringify(options)});
`
  );

  // The pipes stand for the IDE's, and closing the input ends the run
  const plugin = spawn(process.execPath, [main], {
    cwd: project,
    stdio: ["pipe", "ignore", "inherit"]
  });
  const gone = new Promise(resolve => plugin.once("exit", resolve));
  context.after(async () => {
    plugin.kill();
    await gone;
    rmSync(project, {
      recursive: true,
      force: true,
      maxRetries: WAIT_ATTEMPTS
    });
  });

  await until({
    file: log,
    text: `first ${plugin.pid}`
  });
  writeFileSync(value, 'export const value = "second";\n');
  await until({
    file: log,
    text: `second ${plugin.pid}`
  });
  assert.equal(plugin.exitCode, null);
  assert.ok(!existsSync(path.join(installed, "target")));
});
