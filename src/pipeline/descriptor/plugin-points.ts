// Extensions of points that other bundled plugins declare: each plugin's registrations live in a descriptor of their
// own behind an optional dependency, so the plugin still installs where that one is missing.

import { HostPlace } from "#src/manifest/files.js";
import type { PointExtension } from "#src/pipeline/kinds/definition.js";

import type { DescriptorFacts } from "./dev/dev-contributions.ts";
import { splitForDevelopment } from "./dev/dev-descriptor.ts";
import { element } from "./xml.ts";

/** The descriptor one bundled plugin's registrations live in. */
export interface PointDescriptor {
  readonly plugin: string;
  /** Where it goes in the host project. */
  readonly to: string;
  readonly text: string;
}

const DESCRIPTOR_PREFIX = "intellij-svelte-points-";

function descriptorName(plugin: string) {
  return `${DESCRIPTOR_PREFIX}${plugin}.xml`;
}

/** One `<extensions>` block for each namespace, in the order the namespaces first appear. */
function extensionBlocks(extensions: readonly PointExtension[]) {
  return [...Map.groupBy(extensions, ({ namespace }) => namespace)].flatMap(([namespace, grouped]) =>
    element({
      name: "extensions",
      attributes: {
        defaultExtensionNs: namespace
      },
      body: grouped.flatMap(({ xml }) => xml)
    })
  );
}

/**
 * Sorts extensions into what `plugin.xml` holds itself (the platform's, and a plugin's that is already required) and
 * one descriptor for each other bundled plugin.
 *
 * @param options - The extensions outside the platform's namespace, and the plugins the descriptor already requires.
 * @returns The lines for `plugin.xml` and the descriptors, in the order of the plugins' ids.
 * @example
 *   const { lines, descriptors } = planPointDescriptors({ extensions, required: ["JavaScript"] });
 */
export function planPointDescriptors({
  extensions,
  required
}: {
  extensions: readonly PointExtension[];
  required: readonly string[];
}) {
  function isInline({ plugin }: PointExtension) {
    return plugin === undefined || required.includes(plugin);
  }

  const optional = extensions.filter(extension => !isInline(extension));
  const plugins = [...new Set(optional.flatMap(({ plugin }) => plugin ?? []))].toSorted();
  const descriptors: PointDescriptor[] = plugins.map(plugin => ({
    plugin,
    to: `${HostPlace.RESOURCES}/META-INF/${descriptorName(plugin)}`,
    text: `${element({
      name: "idea-plugin",
      attributes: {},
      body: extensionBlocks(optional.filter(extension => extension.plugin === plugin))
    }).join("\n")}\n`
  }));
  return {
    lines: extensionBlocks(extensions.filter(isInline)),
    descriptors
  };
}

/**
 * Adds the optional dependency that names each descriptor.
 *
 * @param options - The text of `plugin.xml` and the descriptors it is to name.
 * @returns The text with one `<depends optional="true">` for each.
 * @example
 *   const pluginXml = withPointDependencies({ pluginXml: rendered, descriptors });
 */
export function withPointDependencies({
  pluginXml,
  descriptors
}: {
  pluginXml: string;
  descriptors: readonly PointDescriptor[];
}) {
  const lines = descriptors.map(
    ({ plugin }) =>
      `  ${element({
        name: "depends",
        attributes: {
          optional: "true",
          "config-file": descriptorName(plugin)
        },
        body: plugin
      }).join("")}\n`
  );
  const close = pluginXml.lastIndexOf("</idea-plugin>");
  return `${pluginXml.slice(0, close)}${lines.join("")}${pluginXml.slice(close)}`;
}

/**
 * A development run's descriptors of other plugins: the host registers their extensions itself, so the jar's
 * descriptor is the same with and without them. One stays only for a point that is not dynamic, which the IDE reads
 * as it starts.
 *
 * @param options - The descriptors a build writes, and what the IDE says about their points.
 * @returns The descriptors the jar keeps and every contribution the host registers.
 * @example
 *   const { kept, contributions } = splitPointDescriptors({ descriptors, facts });
 */
export function splitPointDescriptors({
  descriptors,
  facts
}: {
  descriptors: readonly PointDescriptor[];
  facts: DescriptorFacts;
}) {
  const splits = descriptors.map(descriptor => ({
    descriptor,
    split: splitForDevelopment({
      pluginXml: descriptor.text,
      facts,
      isOptional: true
    })
  }));
  return {
    kept: splits
      .filter(({ split }) => split.contributions.some(({ isStatic }) => isStatic))
      .map(({ descriptor, split }) => ({
        ...descriptor,
        text: split.pluginXml
      })),
    contributions: splits.flatMap(({ split }) => split.contributions)
  };
}
