import { appendFileSync, rmSync } from "node:fs";
import path from "node:path";

import type { ResolvedConfig } from "#src/entrypoints/options.js";
import { PLUGIN_DEPENDENCIES_PROPERTY } from "#src/pipeline/host/host-contract.js";
import type { KindPlan } from "#src/pipeline/kinds/definition.js";
import { planLanguages, SHIM_FOLDERS } from "#src/shims/plan.js";
import { planDeclaredFiles } from "#src/toolchain/manifest.js";

import { writePlannedFiles } from "./files.ts";
import type { PlannedFile } from "./files.ts";

const GRADLE_PROPERTIES = "gradle.properties";
/** The Gradle property of the host project that lists the bundled plugins its classes compile against. */
const BUNDLED_PLUGINS_PROPERTY = "bundledPlugins";

/** What the config's `declarative`, `resources` and `languages` add to a build. */
export interface Declared {
  /** Attributes of `<idea-plugin>` itself. */
  readonly rootAttributes: Readonly<Record<string, string | undefined>>;
  /** Extra children of `<idea-plugin>`, already rendered. */
  readonly lines: readonly string[];
  /** Files of the host project: copied resources, generated classes and descriptors, shipped bundles. */
  readonly files: readonly PlannedFile[];
  /** Ids of bundled plugins the generated classes need at compile time. */
  readonly bundledPlugins: readonly string[];
  /** The plugins of `declarative.depends`, as `id` or `id:version` (`src/java/plugin-dependencies.ts`). */
  readonly pluginDependencies?: readonly string[];
}

/**
 * Plans the code-free part of a plugin; nothing is written yet, so a mistake
 * in the config stops the build before it touches the host project.
 *
 * @param options - The checked config, the project folder its paths are relative to and what each kind adds.
 * @returns What to add to the descriptor and which files to write.
 */
export function planDeclared({
  config,
  root,
  plan = []
}: {
  config: ResolvedConfig;
  root: string;
  plan?: readonly KindPlan[];
}) {
  const declared: Declared = planDeclaredFiles({
    declarative: config.declarative ?? {},
    resources: config.resources ?? [],
    root,
    languages: planLanguages({
      languages: config.languages ?? [],
      root
    }),
    entrypointPoints: plan.flatMap(kind => kind.pluginXml.extensionPoints ?? [])
  });
  return declared;
}

/**
 * Writes what `planDeclared` planned into the host project; it runs after the
 * host is copied and the bundle is built, since both replace their folders.
 *
 * @param options - The host folder and the plan.
 */
export function writeDeclared({ hostDirectory, declared }: { hostDirectory: string; declared: Declared }) {
  for (const folder of SHIM_FOLDERS) {
    rmSync(path.join(hostDirectory, folder), {
      recursive: true,
      force: true
    });
  }

  writePlannedFiles({
    hostDirectory,
    files: declared.files
  });

  if (declared.bundledPlugins.length > 0) {
    // The copy of the host's gradle.properties is fresh on every build, so this never repeats.
    appendFileSync(
      path.join(hostDirectory, GRADLE_PROPERTIES),
      `\n${BUNDLED_PLUGINS_PROPERTY}=${declared.bundledPlugins.join(",")}\n`
    );
  }

  if (declared.pluginDependencies !== undefined && declared.pluginDependencies.length > 0) {
    appendFileSync(
      path.join(hostDirectory, GRADLE_PROPERTIES),
      `\n${PLUGIN_DEPENDENCIES_PROPERTY}=${declared.pluginDependencies.join(",")}\n`
    );
  }
}
