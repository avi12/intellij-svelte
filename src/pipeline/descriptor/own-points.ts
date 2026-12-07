import type { ResolvedConfig } from "#src/entrypoints/options.js";
import type { KindPlan } from "#src/pipeline/kinds/definition.js";

/**
 * The config with the extension points the entrypoints declare beside those of `declarative.extensionPoints`, so
 * one step renders them all.
 *
 * @param options - The checked config and what each kind adds.
 * @returns The config to plan the declared part of the plugin from.
 * @example
 *   const declared = planDeclared({ config: withEntrypointPoints({ config, plan }), root });
 */
export function withEntrypointPoints({ config, plan }: { config: ResolvedConfig; plan: readonly KindPlan[] }) {
  const added = plan.flatMap(kind => kind.pluginXml.extensionPoints ?? []);
  if (added.length === 0) {
    return config;
  }

  const written = config.declarative?.extensionPoints ?? [];
  const names = new Set(written.map(({ name }) => name));
  const clash = added.find(({ name }) => names.has(name));
  if (clash !== undefined) {
    throw new Error(
      `the extension point "${clash.name}" is both a .point.ts entrypoint and in declarative.extensionPoints: remove it from the config`
    );
  }

  return {
    ...config,
    declarative: {
      ...config.declarative,
      extensionPoints: [...written, ...added]
    }
  };
}
