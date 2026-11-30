import { appendFileSync, rmSync } from "node:fs";
import path from "node:path";

import type { ResolvedConfig } from "#src/entrypoints/options.js";
import { planLanguages, SHIM_FOLDERS } from "#src/shims/plan.js";

import { writePlannedFiles } from "./files.ts";
import type { PlannedFile } from "./files.ts";
import { renderDeclarative } from "./render.ts";
import { planResources } from "./resources.ts";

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
}

/**
 * Plans the code-free part of a plugin; nothing is written yet, so a mistake
 * in the config stops the build before it touches the host project.
 *
 * @param options - The checked config and the project folder its paths are relative to.
 * @returns What to add to the descriptor and which files to write.
 */
export function planDeclared({ config, root }: { config: ResolvedConfig; root: string }) {
  const declarative = renderDeclarative(config.declarative ?? {});
  const languages = planLanguages({
    languages: config.languages ?? [],
    root
  });
  const declared: Declared = {
    rootAttributes: declarative.rootAttributes,
    lines: [...declarative.lines, ...languages.lines],
    files: [
      ...planResources({
        resources: config.resources ?? [],
        root
      }),
      ...declarative.files,
      ...languages.files
    ],
    bundledPlugins: languages.bundledPlugins
  };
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
}
