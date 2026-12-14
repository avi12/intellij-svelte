import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { filePatternsSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";

/** A JSON Schema written inline, as an object: `{ type: "object", properties: { ... } }`. */
export type JsonSchemaObject = Readonly<Record<string, unknown>>;

const schemaObjectSchema = z.custom<JsonSchemaObject>(
  value => typeof value === "object" && value !== null && !Array.isArray(value),
  'schema is an object such as { type: "object" }, or the https URL of a schema'
);

const schemaUrlSchema = z.url({
  protocol: /^https?$/u,
  error: 'schema is an object such as { type: "object" }, or the https URL of a schema'
});

/** What a JSON Schema entrypoint says: the files the schema validates and completes, and the schema. */
const jsonSchemaOptionsSchema = z.strictObject({
  filePatterns: filePatternsSchema,
  /** The schema as an object, or the `http(s)` URL the IDE downloads it from, as VS Code's `jsonValidation` `url`. */
  schema: z.union([schemaUrlSchema, schemaObjectSchema]),
  /** What the schema picker in the status bar calls it; the entrypoint's name when left out. */
  name: z.string().min(1).optional()
});

/** The options of a JSON Schema mapping as an entrypoint writes them. */
export type JsonSchemaOptions = z.input<typeof jsonSchemaOptionsSchema>;

interface PlannedJsonSchema extends PlannedProvider {
  readonly title: string;
  /** The URL of a remote schema, or the text of an inline one. */
  readonly source: { readonly url: string } | { readonly text: string };
}

/** The class the JSON plugin asks for the plugin's schemas; it compiles only in a build that has a schema. */
export const JSON_SCHEMA_FACTORY_CLASS = hostClass("jsonschema.HostJsonSchemaProviderFactory");

/** The bundled JSON plugin, which declares the point and owns validation, completion and the schema picker. */
export const JSON_PLUGIN = "com.intellij.modules.json";
const JSON_NAMESPACE = "JavaScript";

/** The key of `intellij-svelte.properties` the host reads the schemas from. */
export const JSON_SCHEMAS_PROPERTY = "jsonSchemas";
const EXPORT_NAME = "jsonSchema";

/**
 * `<name>.json-schema.ts`: a JSON Schema for the files it names, like VS Code's `jsonValidation`. The IDE validates,
 * completes and documents those files from it, and lists it in the schema picker of the status bar.
 */
export const jsonSchemaKind = {
  kind: "json-schema",
  pattern: /^(?<name>[\w-]+)\.json-schema$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: jsonSchemaOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, schema, name: title = name } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      title,
      source: typeof schema === "string" ? { url: schema } : { text: JSON.stringify(schema) }
    };
  },
  pluginXml: planned => ({
    pointExtensions:
      planned.length === 0
        ? []
        : [
            {
              plugin: JSON_PLUGIN,
              namespace: JSON_NAMESPACE,
              xml: element({
                name: "JsonSchema.ProviderFactory",
                attributes: {
                  implementation: JSON_SCHEMA_FACTORY_CLASS
                }
              })
            }
          ]
  }),
  // The schema is data the host reads itself: nothing runs in Node
  entryModule: () => ({}),
  bundledPlugins: planned => (planned.length === 0 ? [] : [JSON_PLUGIN]),
  hostProperties: planned =>
    planned.length === 0
      ? {}
      : {
          [JSON_SCHEMAS_PROPERTY]: JSON.stringify(
            planned.map(({ name, filePatterns, title, source }) => ({
              provider: name,
              filePatterns,
              name: title,
              ...source
            }))
          )
        }
} satisfies EntrypointKindDefinition<typeof jsonSchemaOptionsSchema, PlannedJsonSchema>;
