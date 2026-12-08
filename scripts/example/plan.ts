import { existsSync, globSync, statSync } from "node:fs";
import path from "node:path";

import { CONFIG_FILE } from "#src/pipeline/host/host-contract.js";

const EXAMPLES = "examples";
const BINARY_ENV = "INTELLIJ_SVELTE_HOT";
const BUILT_CLI = path.join("dist", "cli", "main.js");
/** What `dist/` is made from, and the files among them that never reach it. */
const BUILD_INPUTS = ["src/**/*", "scripts/pack/*.ts", "tsconfig.json", "tsconfig.build.json", "package.json"];
const NOT_BUILT = /\.test\.ts$|[/\\]fixtures[/\\]/u;

/** One command to run, and the folder it runs in. */
export interface Step {
  label: string;
  command: string;
  args: string[];
  cwd: string;
}

function newestChange({ repository, patterns }: { repository: string; patterns: string[] }) {
  let newest = 0;
  for (const name of globSync(patterns, { cwd: repository })) {
    const stats = statSync(path.join(repository, name));
    const isInput = stats.isFile() && !NOT_BUILT.test(name);
    if (isInput) {
      newest = Math.max(newest, stats.mtimeMs);
    }
  }

  return newest;
}

function isFrameworkStale(repository: string) {
  if (!existsSync(path.join(repository, BUILT_CLI))) {
    return true;
  }

  const sourceChange = newestChange({
    repository,
    patterns: BUILD_INPUTS
  });
  const outputChange = newestChange({
    repository,
    patterns: ["dist/**/*"]
  });
  return sourceChange > outputChange;
}

function pluginFolder({ repository, plugin }: { repository: string; plugin: string }) {
  const folders = [path.join(repository, EXAMPLES, plugin), path.resolve(repository, plugin)];
  const found = folders.find(folder => existsSync(path.join(folder, CONFIG_FILE)));
  if (found === undefined) {
    const names = exampleNames(repository);
    throw new Error(`no plugin "${plugin}": pass one of ${names.join(", ")}, or a folder that holds ${CONFIG_FILE}`);
  }

  return found;
}

/**
 * What a plugin's build needs first: the framework build when `dist/` is missing or older than its sources, and
 * `cargo build` unless `INTELLIJ_SVELTE_HOT` names a binary.
 *
 * @example
 * preparationSteps({ repository: "." });
 *
 * @param options - The repository, and the environment to read.
 */
export function preparationSteps({ repository, env = process.env }: { repository: string; env?: NodeJS.ProcessEnv }) {
  const steps: Step[] = [];
  if (isFrameworkStale(repository)) {
    steps.push({
      label: "build the framework",
      command: process.execPath,
      args: [path.join("scripts", "pack", "build.ts")],
      cwd: repository
    });
  }

  // cargo skips what is current, so this keeps the binary as new as its sources
  if (env[BINARY_ENV] === undefined) {
    steps.push({
      label: "build svelte-hot",
      command: "cargo",
      args: ["build", "--release"],
      cwd: repository
    });
  }

  return steps;
}

/** The folders of `examples/` that hold a plugin. */
export function exampleNames(repository: string) {
  return globSync(`${EXAMPLES}/*/${CONFIG_FILE}`, { cwd: repository })
    .map(file => path.basename(path.dirname(file)))
    .toSorted();
}

/**
 * The commands that run a plugin under development: the framework build when `dist/` is missing or older than its
 * sources, `cargo build` unless `INTELLIJ_SVELTE_HOT` names a binary, then `intellij-svelte dev`.
 *
 * @example
 * planExample({ repository: ".", plugin: "todo", devArguments: ["--sandbox"] });
 *
 * @param options - The repository, an example's name or a plugin folder, and what `dev` is passed.
 */
export function planExample({
  repository,
  plugin,
  devArguments,
  env = process.env
}: {
  repository: string;
  plugin: string;
  devArguments: string[];
  env?: NodeJS.ProcessEnv;
}) {
  const root = pluginFolder({
    repository,
    plugin
  });
  const steps = preparationSteps({
    repository,
    env
  });
  steps.push({
    label: "start dev",
    command: process.execPath,
    args: [BUILT_CLI, "dev", "--root", root, ...devArguments],
    cwd: repository
  });
  return steps;
}
