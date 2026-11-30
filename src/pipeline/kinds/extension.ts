import { z } from "zod";

import { extensionModel } from "#src/extensions/plan/model-source.js";
import { planExtension } from "#src/extensions/plan/plan-extension.js";
import type { PlannedExtension } from "#src/extensions/plan/plan-extension.js";
import { Wait } from "#src/extensions/policy/wait.js";
import { HostPlace } from "#src/manifest/files.js";
import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";

import { moduleSpecifier } from "./definition.ts";
import type { EntrypointKindDefinition } from "./definition.ts";

const EXTENSIONS_MODULE = `${PACKAGE_NAME}/extensions`;
const EXPORT_NAME = "extension";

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
        .optional()
    })
    .optional()
});

/** What an extension entrypoint exports as `extension`: one `defineExtension(...)`, or an array of them. */
const extensionOptionsSchema = z.union([definitionSchema, z.array(definitionSchema).min(1)]);

/** One extension entrypoint as the build keeps it: the planned extensions and where they are exported from. */
interface PlannedExtensionFile {
  readonly name: string;
  readonly file: string;
  readonly extensions: readonly PlannedExtension[];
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
    const exported = await readOptions();
    const definitions = Array.isArray(exported) ? exported : [exported];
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
  pluginXml: planned => ({
    extensions: planned.flatMap(({ extensions }) => extensions.flatMap(extension => extension.xml)),
    dependencies: [
      ...new Set(planned.flatMap(({ extensions }) => extensions.flatMap(({ dependency }) => dependency ?? [])))
    ]
  }),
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
          ({ file }, index) => `import { ${EXPORT_NAME} as ${EXPORT_NAME}${index} } from ${moduleSpecifier(file)};`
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
