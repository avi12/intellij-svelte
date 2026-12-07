import { z } from "zod";

import { PointType } from "#src/extensions/point/point-type.js";
import { ExtensionPointArea } from "#src/manifest/declarative.js";
import { HostPlace } from "#src/manifest/files.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";

const KOTLIN_TYPES: Readonly<Record<PointType, string>> = {
  [PointType.STRING]: "String",
  [PointType.BOOLEAN]: "Boolean",
  [PointType.INT]: "Int",
  [PointType.DOUBLE]: "Double",
  [PointType.STRING_LIST]: "List<String>",
  [PointType.PROJECT]: "com.intellij.openapi.project.Project",
  [PointType.FILE]: "com.intellij.openapi.vfs.VirtualFile",
  [PointType.VOID]: "Unit"
};

const KOTLIN_KEYWORDS: ReadonlySet<string> = new Set(
  "as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while".split(
    " "
  )
);

/** Names every Java object or JavaScript handle already answers to. */
const TAKEN_METHODS: ReadonlySet<string> = new Set(["equals", "hashCode", "toString", "then"]);

const identifier = z
  .string()
  .regex(/^[a-z][A-Za-z0-9]*$/u, "a name starts with a lower case letter, then letters and digits");
const types = z.enum(PointType);

const methodSchema = z.strictObject({
  parameters: z
    .array(
      z.strictObject({
        name: identifier,
        type: types.exclude(["VOID"])
      })
    )
    .default([]),
  returns: types.default(PointType.VOID)
});

const pointOptionsSchema = z.strictObject(
  {
    name: identifier,
    area: z.enum(ExtensionPointArea).optional(),
    methods: z
      .record(
        identifier.refine(name => !TAKEN_METHODS.has(name), "every object has a method of this name: choose another"),
        methodSchema
      )
      .refine(methods => Object.keys(methods).length > 0, "methods needs at least one method"),
    /** What `defineExtensionPoint` adds for the running plugin. */
    extensions: z.unknown().optional()
  },
  'export the point: export const point = defineExtensionPoint({ name: "greeter", methods: { greet: {} } })'
);

type PointOptions = z.output<typeof pointOptionsSchema>;

/** One point as the build keeps it. */
interface PlannedPoint {
  readonly file: string;
  readonly name: string;
  readonly area: PointOptions["area"];
  readonly methods: PointOptions["methods"];
  readonly packageName: string;
  readonly simpleName: string;
}

function escaped(name: string) {
  return KOTLIN_KEYWORDS.has(name) ? `\`${name}\`` : name;
}

/** The package of a plugin's interfaces: its id, as far as an id can be a package. */
function packageOf(pluginId: string) {
  return pluginId
    .split(".")
    .map(segment => {
      const word = segment.replaceAll(/\W/gu, "_").replace(/^(?=\d)/u, "_");
      return KOTLIN_KEYWORDS.has(word) ? `${word}_` : word;
    })
    .join(".");
}

function interfaceSource({ name, methods, packageName, simpleName }: PlannedPoint) {
  const functions = Object.entries(methods).map(([method, { parameters, returns }]) => {
    const list = parameters.map(parameter => `${escaped(parameter.name)}: ${KOTLIN_TYPES[parameter.type]}`).join(", ");
    const result = returns === PointType.VOID ? "" : `: ${KOTLIN_TYPES[returns]}`;
    return `  fun ${escaped(method)}(${list})${result}`;
  });
  return [
    `package ${packageName}`,
    "",
    `/** Written by the build for the extension point ${name}: do not edit. */`,
    `interface ${simpleName} {`,
    ...functions,
    "}",
    ""
  ].join("\n");
}

function requireDistinct(planned: readonly PlannedPoint[]) {
  const seen = new Map<string, string>();
  for (const { simpleName, name, file } of planned) {
    const other = seen.get(simpleName);
    if (other !== undefined) {
      throw new Error(`${file} and ${other} both declare the extension point "${name}": give one another name`);
    }

    seen.set(simpleName, file);
  }
}

/**
 * `<name>.point.ts`: an extension point of the plugin's own, for other plugins. The build writes its Kotlin
 * interface and declares it, dynamic, in `plugin.xml`; the app calls the implementations over the bridge.
 */
export const extensionPointKind = {
  kind: "extension-point",
  pattern: /^(?<name>[\w-]+)\.point$/u,
  indexFile: "index.ts",
  exportName: "point",
  optionsSchema: pointOptionsSchema,
  async plan({ entrypoint: { file }, config, readOptions }) {
    const { name, area, methods } = await readOptions();
    return {
      file,
      name,
      area,
      methods,
      packageName: packageOf(config.manifest.id),
      simpleName: `${name.charAt(0).toUpperCase()}${name.slice(1)}`
    };
  },
  pluginXml(planned) {
    requireDistinct(planned);
    return {
      extensionPoints: planned.map(({ name, area, packageName, simpleName }) => ({
        name,
        interface: `${packageName}.${simpleName}`,
        isDynamic: true,
        ...(area !== undefined && {
          area
        })
      }))
    };
  },
  // The app reaches the implementations through the point the entrypoint exports
  entryModule: () => ({}),
  hostFiles(planned) {
    const files: Record<string, HostFile> = {};
    for (const point of planned) {
      const folder = `${HostPlace.KOTLIN}/${point.packageName.replaceAll(".", "/")}`;
      files[`${folder}/${point.simpleName}.kt`] = { content: interfaceSource(point) };
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof pointOptionsSchema, PlannedPoint>;
