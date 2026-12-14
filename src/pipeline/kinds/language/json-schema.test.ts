import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { JSON_PLUGIN, JSON_SCHEMA_FACTORY_CLASS, JSON_SCHEMAS_PROPERTY, jsonSchemaKind } from "./json-schema.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.toys",
    name: "Toys",
    vendor: {
      name: "Example"
    },
    description: "Helps with toys."
  }
});

function plan(entries: Readonly<Record<string, unknown>>) {
  return bindKind(jsonSchemaKind).plan({
    entrypoints: Object.keys(entries).map(name => ({
      kind: jsonSchemaKind.kind,
      name,
      file: `/app/entrypoints/${name}.json-schema.ts`
    })),
    config: CONFIG,
    exportsOf: async file => ({ jsonSchema: entries[path.basename(file, ".json-schema.ts")] })
  });
}

test("a schema registers the JSON plugin's factory behind the JSON plugin and lists itself for the host", async () => {
  const planned = await plan({
    toy: {
      filePatterns: ["toy.config.json"],
      name: "Toy config",
      schema: {
        type: "object",
        required: ["name"]
      }
    },
    remote: {
      filePatterns: ["conf/**/*.json"],
      schema: "https://example.com/schema.json"
    }
  });
  assert.deepEqual(planned.bundledPlugins, [JSON_PLUGIN]);
  assert.deepEqual(planned.pluginXml.pointExtensions, [
    {
      plugin: JSON_PLUGIN,
      namespace: "JavaScript",
      xml: [`<JsonSchema.ProviderFactory implementation="${JSON_SCHEMA_FACTORY_CLASS}"/>`]
    }
  ]);
  assert.deepEqual(JSON.parse(planned.hostProperties[JSON_SCHEMAS_PROPERTY] ?? ""), [
    {
      provider: "toy",
      filePatterns: ["toy.config.json"],
      name: "Toy config",
      text: '{"type":"object","required":["name"]}'
    },
    {
      provider: "remote",
      filePatterns: ["conf/**/*.json"],
      name: "remote",
      url: "https://example.com/schema.json"
    }
  ]);
  assert.deepEqual(planned.entryModule, {});
});

test("a schema that is neither an object nor an http URL fails the plan with the fix", async () => {
  await assert.rejects(
    plan({
      bad: {
        filePatterns: ["*.json"],
        schema: "schema.json"
      }
    }),
    /an object such as \{ type: "object" \}, or the https URL of a schema/u
  );
});

test("without a schema the plugin needs nothing of the JSON plugin", async () => {
  const planned = await plan({});
  assert.deepEqual(planned.bundledPlugins, []);
  assert.deepEqual(planned.pluginXml.pointExtensions, []);
  assert.deepEqual(planned.hostProperties, {});
});
