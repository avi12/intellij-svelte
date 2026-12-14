import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";

/** A JSON Schema of an object, the shape MCP takes a tool's input in. */
export interface JsonObjectSchema {
  readonly type: "object";
  readonly properties?: Readonly<Record<string, unknown>>;
  readonly required?: readonly string[];
  readonly [keyword: string]: unknown;
}

/** A tool's input: a zod object, which also types and checks `input`, or a JSON Schema of an object. */
export type ToolInputSchema = z.ZodObject | JsonObjectSchema;

/** What `run` is given as `input`: the zod object's output, or any object for a JSON Schema. */
export type ToolInput<Schema> = Schema extends z.ZodType ? z.output<Schema> : Readonly<Record<string, unknown>>;

/** What `run` returns: text for the agent, or an object it gets both as JSON text and as structured content. */
export type ToolResult = string | Readonly<Record<string, unknown>> | undefined | void;

/** The options of a `<name>.language-model-tool.ts`, typed by its `inputSchema`. */
export interface LanguageModelToolOptions<Schema extends ToolInputSchema = ToolInputSchema> {
  /** The name people read in the IDE's MCP settings; the entrypoint's `<name>` when left out. */
  readonly title?: string;
  /** What the tool does and when to call it, for the model (VS Code's `modelDescription`). */
  readonly description: string;
  /** The tool's arguments; none when left out. */
  readonly inputSchema?: Schema;
  /** Runs one call, given the arguments `inputSchema` checked; a throw is answered as a failed call with its message. */
  run(context: { input: ToolInput<Schema> }): MaybePromise<ToolResult>;
}

function isInputSchema(value: unknown) {
  if (value instanceof z.ZodObject) {
    return true;
  }

  return typeof value === "object" && value !== null && "type" in value && value.type === "object";
}

const languageModelToolSchema = z.strictObject({
  title: z.string().min(1).optional(),
  description: z.string().min(1),
  inputSchema: z
    .custom<ToolInputSchema>(
      isInputSchema,
      'inputSchema is a zod object, z.object({ query: z.string() }), or a JSON Schema of type "object"'
    )
    .optional(),
  run: z.custom<LanguageModelToolOptions["run"]>(
    value => typeof value === "function",
    "run is a function: run({ input }) { return text }"
  )
});

/** Where JSON Schema (and zod's `toJSONSchema`) keeps shared definitions, which its `$ref`s name. */
const DEFINITIONS_KEY = "$defs";

const jsonSchemaParts = z.looseObject({
  properties: z.record(z.string(), z.unknown()).default({}),
  required: z.array(z.string()).default([]),
  [DEFINITIONS_KEY]: z.record(z.string(), z.unknown()).default({})
});

/**
 * The parts of a tool's input schema the IDE's MCP server takes: its properties, the required ones and its shared
 * definitions. A zod object is converted as its input, the JSON its callers send.
 *
 * @example
 * toolInputJsonSchema(z.object({ query: z.string() }));
 * // { properties: { query: { type: "string" } }, required: ["query"], definitions: {} }
 * @param schema - The tool's `inputSchema`, or nothing for a tool that takes no arguments.
 * @returns The properties, the required names and the definitions.
 */
export function toolInputJsonSchema(schema: ToolInputSchema | undefined) {
  const json =
    schema instanceof z.ZodObject
      ? z.toJSONSchema(schema, {
          io: "input",
          unrepresentable: "any"
        })
      : (schema ?? {});
  const { properties, required, [DEFINITIONS_KEY]: definitions } = jsonSchemaParts.parse(json);
  return {
    properties,
    required,
    definitions
  };
}

interface PlannedLanguageModelTool {
  readonly name: string;
  readonly file: string;
  readonly title: string;
  readonly description: string;
  readonly input: ReturnType<typeof toolInputJsonSchema>;
}

/** The plugin that declares the IDE's MCP server and its tools point. */
const MCP_SERVER_PLUGIN = "com.intellij.mcpServer";
const MCP_SERVER_NAMESPACE = "com.intellij.mcpServer";
/** The host's `McpToolsProvider`, which lists every tool from the properties and asks the app's `run`. */
const TOOLS_PROVIDER_CLASS = hostClass("mcp.HostMcpToolsProvider");
/** The key of `intellij-svelte.properties` the host reads the tools from. */
export const LANGUAGE_MODEL_TOOLS_PROPERTY = "languageModelTools";
const EXPORT_NAME = "languageModelTool";
const FEATURE = "languageModelToolsFeature";

/**
 * `<name>.language-model-tool.ts`: one tool the IDE's MCP server offers agents (`mcpServer.mcpToolsProvider`), as VS
 * Code's `lm.registerTool` with `contributes.languageModelTools`. Its arguments are one schema: a zod object types
 * `run`'s `input` and checks each call, and the host gets it as JSON Schema.
 */
export const languageModelToolKind = {
  kind: "language-model-tool",
  pattern: /^(?<name>[\w-]+)\.language-model-tool$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: languageModelToolSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { title = name, description, inputSchema } = await readOptions();
    return {
      name,
      file,
      title,
      description,
      input: toolInputJsonSchema(inputSchema)
    };
  },
  pluginXml: planned => ({
    pointExtensions:
      planned.length === 0
        ? []
        : [
            {
              plugin: MCP_SERVER_PLUGIN,
              namespace: MCP_SERVER_NAMESPACE,
              xml: element({
                name: "mcpToolsProvider",
                attributes: {
                  implementation: TOOLS_PROVIDER_CLASS
                }
              })
            }
          ]
  }),
  entryModule: planned =>
    planned.length === 0
      ? {}
      : {
          imports: [
            `import { ${FEATURE} } from "${PACKAGE_NAME}";`,
            ...planned.map(
              (one, i) =>
                `import { ${exportOf({
                  planned: one,
                  fallback: EXPORT_NAME
                })} as ${EXPORT_NAME}${i} } from ${moduleSpecifier(one.file)};`
            )
          ],
          features: [
            `${FEATURE}({ ${planned.map(({ name }, i) => `${JSON.stringify(name)}: ${EXPORT_NAME}${i}`).join(", ")} })`
          ]
        },
  bundledPlugins: planned => (planned.length === 0 ? [] : [MCP_SERVER_PLUGIN]),
  hostProperties: planned =>
    planned.length === 0
      ? {}
      : {
          [LANGUAGE_MODEL_TOOLS_PROPERTY]: JSON.stringify(
            planned.map(({ name, title, description, input }) => ({
              provider: name,
              title,
              description,
              ...input
            }))
          )
        }
} satisfies EntrypointKindDefinition<typeof languageModelToolSchema, PlannedLanguageModelTool>;
