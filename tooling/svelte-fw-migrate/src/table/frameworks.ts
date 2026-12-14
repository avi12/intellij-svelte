import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

/** The frameworks the codemod knows, by the short name `--framework` takes */
export const FRAMEWORK = {
  INTELLIJ: "ij",
  VSCODE: "vs",
  WINUI: "wui"
} as const;

export type Framework = (typeof FRAMEWORK)[keyof typeof FRAMEWORK];

/**
 * How each framework is found and where its table comes from. A new framework is one row here plus the
 * `migrations.json` its package publishes (schema: `table/schema.ts`)
 */
export const FRAMEWORKS = {
  [FRAMEWORK.INTELLIJ]: {
    packageName: "intellij-svelte",
    configFile: "intellij-svelte.config.ts"
  },
  [FRAMEWORK.VSCODE]: {
    packageName: "vscode-svelte",
    configFile: "vscode-svelte.config.ts"
  },
  [FRAMEWORK.WINUI]: {
    packageName: "winui-svelte",
    configFile: "winui.config.ts"
  }
} as const satisfies Record<
  Framework,
  {
    packageName: string;
    configFile: string;
  }
>;

const DEPENDENCIES = z.record(z.string(), z.string()).optional();

/** The part of an app's package.json the codemod reads */
export const APP_PACKAGE = z.looseObject({
  dependencies: DEPENDENCIES,
  devDependencies: DEPENDENCIES,
  peerDependencies: DEPENDENCIES,
  scripts: z.record(z.string(), z.string()).optional()
});

/**
 * Reads and validates the app's package.json, if it has one
 * @example
 * const manifest = readAppPackage("examples/hello");
 * console.log(manifest?.scripts);
 */
function readAppPackage(appDirectory: string) {
  const file = path.join(appDirectory, "package.json");
  if (!existsSync(file)) {
    return undefined;
  }

  return APP_PACKAGE.parse(JSON.parse(readFileSync(file, "utf8")));
}

/**
 * Finds the framework an app is built on: a dependency in its package.json first, else its config file
 * @example
 * const framework = detectFramework("examples/hello");
 * console.log(framework); // "ij"
 */
export function detectFramework(appDirectory: string) {
  const manifest = readAppPackage(appDirectory);
  const names = new Set(
    [manifest?.dependencies, manifest?.devDependencies, manifest?.peerDependencies].flatMap(list =>
      Object.keys(list ?? {})
    )
  );
  const entries = Object.values(FRAMEWORK);
  const byDependency = entries.find(framework => names.has(FRAMEWORKS[framework].packageName));
  if (byDependency) {
    return byDependency;
  }

  return entries.find(framework => existsSync(path.join(appDirectory, FRAMEWORKS[framework].configFile)));
}
