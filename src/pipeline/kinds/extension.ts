import { z } from "zod";

import { EXTENSION_NEEDS } from "#src/extensions/needs.js";
import { Wait } from "#src/extensions/wait.js";
import { HostPlace } from "#src/manifest/files.js";
import { extensionModel } from "#src/metadata/model-source.js";
import { PLATFORM_PLUGIN } from "#src/metadata/model.js";
import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { planExtension, type PlannedExtension } from "#src/toolchain/extensions.js";

import { exportOf, moduleSpecifier } from "./definition.ts";
import type { EntrypointKindDefinition } from "./definition.ts";

const EXTENSIONS_MODULE = `${PACKAGE_NAME}/extensions`;
const EXPORT_NAME = "extension";

const NEEDS_HINT = `needs lists what the project must have for the IDE to ask the extension: ${EXTENSION_NEEDS.map(need => `["${need}"]`).join(" or ")}; leave it out when the methods can answer without`;

const definitionSchema = z.object({
  point: z.string(),
  implementation: z.record(z.string(), z.unknown()),
  options: z
    .object({
      id: z
        .string()
        .regex(/^[\w.-]+$/u, "an extension id is letters, digits, dots, dashes and underscores")
        .optional(),
      attributes: z.record(z.string(), z.unknown()).optional(),
      waits: z
        .record(
          z.string(),
          z.object({
            wait: z.enum([Wait.WAIT_CANCELLABLE, Wait.WAIT_EDT_BOUNDED, Wait.CACHED]).optional(),
            timeoutMs: z.number().positive().optional()
          })
        )
        .optional(),
      needs: z.array(z.enum(EXTENSION_NEEDS, NEEDS_HINT), NEEDS_HINT).optional()
    })
    .optional()
});

/** What an extension entrypoint exports as `extension`: one `defineExtension(...)`, or an array of them. */
const extensionOptionsSchema = z.preprocess(
  // One is read as a list of one, not by a union, whose error hides what is wrong with either
  exported => [exported].flat(),
  z.array(definitionSchema).min(1)
);

/** One extension entrypoint as the build keeps it: the planned extensions and where they are exported from. */
interface PlannedExtensionFile {
  readonly name: string;
  readonly file: string;
  readonly extensions: readonly PlannedExtension[];
}

/** Whether an extension goes in the descriptor's own `com.intellij` block. */
function isPlatform({ plugin, namespace }: PlannedExtension) {
  return plugin === undefined && namespace === undefined;
}

function extensionsOf(planned: readonly PlannedExtensionFile[]) {
  return planned.flatMap(({ extensions }) => extensions);
}

/**
 * `<name>.extension.ts`: an implementation of any extension point of the IDE,
 * written in TypeScript. The build generates a Kotlin class that extends the
 * point's base type and forwards each method the file gives to it.
 */
export const extensionKind = {
  kind: "extension",
  pattern: /^(?<name>[\w-]+)\.extension$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: extensionOptionsSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const definitions = await readOptions();
    const model = await extensionModel();
    const extensions = definitions.map((definition, index) =>
      planExtension({
        model,
        extension: definition,
        id: definition.options?.id ?? (definitions.length === 1 ? name : `${name}-${index + 1}`),
        rules: config.extensions,
        isStrict: true
      })
    );
    const planned: PlannedExtensionFile = {
      name,
      file,
      extensions
    };
    return planned;
  },
  pluginXml(planned) {
    const extensions = extensionsOf(planned);
    return {
      extensions: extensions.filter(isPlatform).flatMap(extension => extension.xml),
      pointExtensions: extensions
        .filter(extension => !isPlatform(extension))
        .map(({ plugin, namespace = PLATFORM_PLUGIN, xml }) => ({
          plugin,
          namespace,
          xml
        })),
      dependencies: [...new Set(extensions.flatMap(({ dependency }) => dependency ?? []))]
    };
  },
  bundledPlugins: planned => [...new Set(extensionsOf(planned).flatMap(({ plugin }) => plugin ?? []))].toSorted(),
  entryModule(planned) {
    if (planned.length === 0) {
      return {};
    }

    const bindings = planned.flatMap(({ extensions }, fileIndex) =>
      extensions.map(
        (extension, index) =>
          `{ id: ${JSON.stringify(extension.id)}, shapes: ${JSON.stringify(extension.shapes)}, definition: [${EXPORT_NAME}${fileIndex}].flat()[${index}] }`
      )
    );
    return {
      imports: [
        ...planned.map(
          (one, index) =>
            `import { ${exportOf({
              planned: one,
              fallback: EXPORT_NAME
            })} as ${EXPORT_NAME}${index} } from ${moduleSpecifier(one.file)};`
        ),
        `import { extensionsFeature } from "${EXTENSIONS_MODULE}";`
      ],
      features: [`extensionsFeature([${bindings.join(", ")}])`]
    };
  },
  hostFiles: planned =>
    Object.fromEntries(
      planned.flatMap(({ extensions }) =>
        extensions.map(({ kotlin }) => [`${HostPlace.KOTLIN}/${kotlin.path}`, { content: kotlin.text }] as const)
      )
    )
} satisfies EntrypointKindDefinition<typeof extensionOptionsSchema, PlannedExtensionFile>;
