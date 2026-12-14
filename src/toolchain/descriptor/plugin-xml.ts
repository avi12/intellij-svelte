// `META-INF/plugin.xml` and what `splitMode` adds to it, which the toolchain addon renders
// (`tooling/crates/toolchain/src/descriptor`).

import { z } from "zod";

import type { Manifest } from "#src/entrypoints/options.js";
import type { Declared } from "#src/manifest/plan.js";
import {
  DEV_SURFACE_OPENER_CLASS,
  HOST_PACKAGE,
  JCEF_MODULE,
  OPTIONAL_DESCRIPTOR,
  PLATFORM_MODULE,
  PLUGIN_ID_TOKEN,
  stickyNotificationGroupId,
  TERMINAL_PLUGIN,
  TEST_RUNNER_MODULE
} from "#src/pipeline/host/host-contract.js";
import type { BuildPlan } from "#src/pipeline/plan.js";
import { runStep, toolchain } from "#src/toolchain/addon.js";

const splitSchema = z.strictObject({
  pluginXml: z.string(),
  files: z.array(
    z.strictObject({
      to: z.string(),
      text: z.string()
    })
  ),
  properties: z.record(z.string(), z.string())
});

/**
 * The plugin descriptor for a build plan: the identity from the manifest, and
 * the lines each entrypoint kind adds, each pointing at the one generic host
 * class for its kind; a part the plugin does not have is not declared.
 *
 * @param options - The manifest, the version, the plan, the IDE plugins and modules the library's own components need
 *   (see `requires`) and what the config's `declarative` and `languages` add.
 * @returns The text of `META-INF/plugin.xml`.
 * @example
 *   const pluginXml = renderPluginXml({ manifest, version: "1.0.0", plan });
 */
export function renderPluginXml({
  manifest: { id, name, vendor, description, sinceBuild },
  version,
  plan,
  required = [],
  declared
}: {
  manifest: Manifest;
  version: string;
  plan: BuildPlan;
  required?: readonly string[];
  declared?: Pick<Declared, "rootAttributes" | "lines">;
}) {
  return runStep({
    step: toolchain().renderPluginXml,
    input: {
      manifest: {
        id,
        name,
        vendor,
        description,
        sinceBuild
      },
      version,
      stickyGroupId: stickyNotificationGroupId(id),
      extensions: plan
        .flatMap(kind => kind.pluginXml.extensions ?? [])
        .map(line => line.replaceAll(PLUGIN_ID_TOKEN, id)),
      actions: plan.flatMap(kind => kind.pluginXml.actions ?? []),
      dependencies: [...required, ...plan.flatMap(kind => kind.pluginXml.dependencies ?? [])],
      modules: plan.flatMap(kind => kind.pluginXml.modules ?? []),
      rootAttributes: declared?.rootAttributes,
      lines: declared?.lines ?? [],
      contract: {
        platformModule: PLATFORM_MODULE,
        optionalModules: [JCEF_MODULE, TEST_RUNNER_MODULE, TERMINAL_PLUGIN],
        optionalDescriptor: OPTIONAL_DESCRIPTOR,
        surfaceOpenerClass: DEV_SURFACE_OPENER_CLASS
      }
    },
    schema: z.string()
  });
}

/**
 * Adds split mode to a descriptor, and says which files and host properties go with it.
 *
 * @param options - The plugin's id and the descriptor the jar gets.
 * @returns The descriptor with the modules, the host project's files and the host's properties.
 * @example
 *   const split = splitMode({ pluginId: "com.example.todo", pluginXml });
 */
export function splitMode({ pluginId, pluginXml }: { pluginId: string; pluginXml: string }) {
  const split = runStep({
    step: toolchain().splitMode,
    input: {
      pluginId,
      pluginXml,
      hostPackage: HOST_PACKAGE
    },
    schema: splitSchema
  });
  return {
    ...split,
    files: Object.fromEntries(split.files.map(({ to, text }) => [to, { content: text }] as const))
  };
}
