// What a development run writes instead of a build's descriptors: the jar's, and the contributions the host registers.

import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { extensionModel } from "#src/metadata/model-source.js";
import { splitPointDescriptors, withPointDependencies } from "#src/pipeline/descriptor/plugin-points.js";
import type { PointDescriptor } from "#src/pipeline/descriptor/plugin-points.js";
import { DEV_CONTRIBUTIONS_FILE, OPTIONAL_DESCRIPTOR } from "#src/pipeline/host/host-contract.js";

import { dependenciesOf, identityOf, splitForDevelopment, withOptionalDependencies } from "./dev-descriptor.ts";
import { resourceDigests } from "./dev-resources.ts";
import { type UserCode, userContributions, withOptionalPlugins } from "./dev-user-code.ts";

/** A descriptor an optional dependency names (`config-file`), which `declarative.depends` writes beside plugin.xml. */
function isOptionalDescriptor(file: PlannedFile): file is Extract<PlannedFile, { text: string }> {
  return "text" in file && file.to.startsWith(`${HostPlace.RESOURCES}/META-INF/`) && file.to.endsWith(".xml");
}

/**
 * A development run's descriptors: the parts the jar keeps, and the contributions the host registers itself, so an
 * edit of one applies to the running IDE. The jar depends only on what the plugin uses: a dependency on a plugin that
 * gains modules when another loads would make the IDE unload this one. What is added later the host links as it
 * applies (`links`).
 *
 * @param options - The descriptor a build writes, and the files `declarative` adds (an optional dependency's among them).
 * @returns The jar's descriptor, the declared files with theirs split the same way, and the files of the run.
 */
export async function developmentDescriptor({
  pluginXml,
  declaredFiles,
  entrypointFiles,
  pointDescriptors,
  userCode,
  pluginBundle
}: {
  pluginXml: string;
  declaredFiles: readonly PlannedFile[];
  /** The resources the entrypoints write (a theme's JSON), which an extension names like a declared one. */
  entrypointFiles: readonly PlannedFile[];
  pointDescriptors: readonly PointDescriptor[];
  /** `java/plugin.xml` and the plugins the code compiles against. */
  userCode?: UserCode;
  /** `declarative.resourceBundle`. */
  pluginBundle: string | undefined;
}) {
  const model = await extensionModel();
  const pointsByName = new Map(model.extensionPoints.map(point => [point.name, point]));
  const topics = new Map(model.listenerTopics.map(topic => [topic.listenerInterface, topic]));
  const facts = {
    resources: resourceDigests([...declaredFiles, ...entrypointFiles]),
    pluginBundle,
    pointOf: (name: string) => pointsByName.get(name),
    topicOf: (listenerInterface: string) => topics.get(listenerInterface)
  };
  const main = splitForDevelopment({
    pluginXml,
    facts
  });
  const optional = declaredFiles.map(file =>
    isOptionalDescriptor(file)
      ? {
          file: {
            to: file.to,
            text: ""
          },
          split: splitForDevelopment({
            pluginXml: file.text,
            facts,
            isOptional: true
          })
        }
      : {
          file,
          split: undefined
        }
  );
  const points = splitPointDescriptors({
    descriptors: pointDescriptors,
    facts
  });
  const contributions = [
    ...main.contributions,
    ...optional.flatMap(({ split }) => split?.contributions ?? []),
    ...points.contributions,
    ...(userCode
      ? userContributions({
          userCode,
          facts
        })
      : [])
  ];
  const jarXml = withOptionalDependencies({
    pluginXml: withPointDependencies({
      pluginXml: withOptionalPlugins({
        pluginXml: main.pluginXml,
        plugins: userCode?.dependencies ?? []
      }),
      descriptors: points.kept
    }),
    plugins: contributions.flatMap(({ point }) => pointsByName.get(point ?? "")?.declaringPlugin ?? [])
  });
  return {
    pluginXml: jarXml,
    declaredFiles: [
      ...optional.map(({ file, split }) =>
        split === undefined
          ? file
          : {
              ...file,
              text: split.pluginXml
            }
      ),
      ...points.kept.map(({ to, text }) => ({
        to,
        text
      }))
    ],
    files: {
      [`${HostPlace.RESOURCES}/${DEV_CONTRIBUTIONS_FILE}`]: {
        content: `${JSON.stringify(
          {
            identity: identityOf(pluginXml),
            links: dependenciesOf(jarXml),
            contributions
          },
          undefined,
          2
        )}\n`
      },
      ...optionalDescriptorFile()
    }
  };
}

/** The empty descriptor every optional dependency the build adds names. */
export function optionalDescriptorFile() {
  return {
    [`${HostPlace.RESOURCES}/META-INF/${OPTIONAL_DESCRIPTOR}`]: {
      content: "<idea-plugin/>\n"
    }
  };
}
