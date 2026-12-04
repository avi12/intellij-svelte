import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { RUN_EDITOR_SURFACE_PREFIX } from "#src/protocol/areas/execution/run.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

import { runConfigurationSchema } from "./run-definition.ts";

/** The key of `intellij-svelte.properties` the host reads the run configuration types from. */
export const RUN_CONFIGURATIONS_PROPERTY = "runConfigurations";

const EXPORT_NAME = "runConfiguration";
const FEATURE = "runConfigurationsFeature";
const REPLACE = "replaceRunConfigurationInDevelopment";
const TYPE_BASE = "HostConfigurationType";
const PRODUCER_BASE = "HostRunProducer";
const RUN_PACKAGE = hostClass("run");

/** A run configuration type as plugin.xml declares it, the host reads it and the bundle runs it. */
interface PlannedRunConfiguration {
  /** The entrypoint's name: what the wire and the stored configurations call the type. */
  readonly type: string;
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: string | undefined;
  readonly iconFile: string | undefined;
  readonly filePatterns: readonly string[];
  readonly hasEditor: boolean;
  readonly file: string;
}

function typeClass(type: string) {
  return `${pascalCase(type)}RunConfigurationType`;
}

function producerClass(type: string) {
  return `${pascalCase(type)}RunConfigurationProducer`;
}

// A plugin.xml entry cannot tell a shared class which type it is, so each gets a subclass that only says so.
function subclass({ name, base, type }: { name: string; base: string; type: string }) {
  return kotlinFile({
    name,
    imports: [`${RUN_PACKAGE}.${base}`],
    declaration: [
      `/** A run configuration of the plugin, generated from its \`.run\` entrypoint; do not edit. */`,
      `class ${name} : ${base}(${kotlinString(type)})`
    ]
  });
}

/** `<name>.run.ts`: a type of run configuration, with its options, editor, producer and what Run starts. */
export const runConfigurationKind = {
  kind: "runConfiguration",
  pattern: /^(?<name>[\w-]+)\.run$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: runConfigurationSchema,
  async plan({ entrypoint: { name: type, file }, config, readOptions }) {
    const { name = type, description = name, icon, editor, producer } = await readOptions();
    return {
      type,
      id: `${config.manifest.id}.run.${type}`,
      name,
      description,
      ...planIcon({
        icon,
        name: type,
        file
      }),
      filePatterns: producer?.filePatterns ?? [],
      hasEditor: editor !== undefined,
      file
    };
  },
  pluginXml: planned => ({
    extensions: planned.flatMap(({ type, filePatterns }) => [
      ...element({
        name: "configurationType",
        attributes: {
          implementation: generatedClass(typeClass(type))
        }
      }),
      ...(filePatterns.length === 0
        ? []
        : element({
            name: "runConfigurationProducer",
            attributes: {
              implementation: generatedClass(producerClass(type))
            }
          }))
    ])
  }),
  entryModule: planned =>
    planned.length === 0
      ? {}
      : {
          imports: [
            `import { ${REPLACE}, ${FEATURE} } from "${PACKAGE_NAME}";`,
            ...planned.map(({ file }, i) => `import { ${EXPORT_NAME} as run${i} } from ${moduleSpecifier(file)};`)
          ],
          features: [`${FEATURE}({ ${planned.map(({ type }, i) => `${JSON.stringify(type)}: run${i}`).join(", ")} })`],
          hotUpdates: planned.map(
            ({ type, file }) =>
              `import.meta.hot?.accept(${moduleSpecifier(file)}, module => ${REPLACE}({ type: ${JSON.stringify(type)}, definition: module?.${EXPORT_NAME} }));`
          )
        },
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[RUN_CONFIGURATIONS_PROPERTY] = JSON.stringify(
        planned.map(({ type, id, name, description, icon, filePatterns, hasEditor }) => ({
          type,
          id,
          name,
          description,
          icon,
          filePatterns,
          editorSurface: hasEditor ? `${RUN_EDITOR_SURFACE_PREFIX}${type}` : undefined
        }))
      );
    }

    return properties;
  },
  hostFiles(planned) {
    const files: Record<string, HostFile> = {};
    for (const { type, filePatterns, icon, iconFile, file } of planned) {
      const classes = [
        subclass({
          name: typeClass(type),
          base: TYPE_BASE,
          type
        }),
        ...(filePatterns.length === 0
          ? []
          : [
              subclass({
                name: producerClass(type),
                base: PRODUCER_BASE,
                type
              })
            ])
      ];
      for (const { path, text } of classes) {
        files[`${HostPlace.KOTLIN}/${path}`] = { content: text };
      }

      Object.assign(
        files,
        iconHostFiles({
          icon,
          iconFile,
          file
        })
      );
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof runConfigurationSchema, PlannedRunConfiguration>;
