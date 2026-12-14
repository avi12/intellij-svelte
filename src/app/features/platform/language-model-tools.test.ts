import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "zod";

import { defineLanguageModelTool } from "#src/entrypoints/define/define-platform.js";
import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import {
  LANGUAGE_MODEL_TOOLS_PROPERTY,
  languageModelToolKind,
  toolInputJsonSchema
} from "#src/pipeline/kinds/platform/language-model-tool.js";
import { LanguageModelToolsMessageType } from "#src/protocol/areas/platform/language-model-tools.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { languageModelToolsFeature } from "./language-model-tools.ts";

const countTodos = defineLanguageModelTool({
  description: "Counts TODOs",
  inputSchema: z.object({
    text: z.string(),
    limit: z.number().default(10)
  }),
  run({ input }) {
    // `input` is typed by the zod object: `text` is a string, `limit` a number
    const count = Math.min(input.text.split("TODO").length - 1, input.limit);
    return count === 0 ? "none" : { count };
  }
});

const failing = defineLanguageModelTool({
  description: "Always fails",
  inputSchema: {
    type: "object",
    properties: {}
  },
  run() {
    throw new Error("offline");
  }
});

async function call({ provider, input }: { provider: string; input: Record<string, string> }) {
  const ide = await createFakeIde({
    features: [
      languageModelToolsFeature({
        "count-todos": countTodos,
        failing
      })
    ]
  });
  try {
    return await ide.host.sendMessage(LanguageModelToolsMessageType.INVOKE_LANGUAGE_MODEL_TOOL, {
      provider,
      input
    });
  } finally {
    await ide.stop();
  }
}

test("a call is checked by the zod schema, and an object answer reaches the agent as text and as JSON", async () => {
  assert.deepEqual(
    await call({
      provider: "count-todos",
      input: {
        text: "TODO a TODO b"
      }
    }),
    {
      text: '{\n  "count": 2\n}',
      structured: {
        count: 2
      },
      isError: false
    }
  );
  assert.deepEqual(
    await call({
      provider: "count-todos",
      input: {
        text: "done"
      }
    }),
    {
      text: "none",
      structured: null,
      isError: false
    }
  );
});

test("wrong arguments, a throw and an unknown tool are failed calls with a reason, never a broken answer", async () => {
  const wrong = await call({
    provider: "count-todos",
    input: {
      limit: "x"
    }
  });
  assert.equal(wrong.isError, true);
  assert.match(wrong.text, /input schema[\s\S]*text/u);
  assert.deepEqual(
    await call({
      provider: "failing",
      input: {}
    }),
    {
      text: "offline",
      structured: null,
      isError: true
    }
  );
  assert.match(
    (
      await call({
        provider: "nope",
        input: {}
      })
    ).text,
    /no tool named "nope"/u
  );
});

test("the input schema reaches the host as its properties, required names and definitions", () => {
  assert.deepEqual(
    toolInputJsonSchema(
      z.object({
        query: z.string(),
        max: z.number().optional()
      })
    ),
    {
      properties: {
        query: {
          type: "string"
        },
        max: {
          type: "number"
        }
      },
      required: ["query"],
      definitions: {}
    }
  );
  assert.deepEqual(toolInputJsonSchema(undefined), {
    properties: {},
    required: [],
    definitions: {}
  });
  assert.deepEqual(
    toolInputJsonSchema({
      type: "object",
      properties: {
        id: {
          type: "integer"
        }
      },
      required: ["id"]
    }),
    {
      properties: {
        id: {
          type: "integer"
        }
      },
      required: ["id"],
      definitions: {}
    }
  );
});

test("<name>.language-model-tool.ts registers the MCP tools provider behind the MCP server plugin", async () => {
  const config = configSchema.parse({
    manifest: {
      id: "com.example.notes",
      name: "Notes",
      vendor: {
        name: "Example"
      },
      description: "Helps with notes."
    }
  });
  const plan = await bindKind(languageModelToolKind).plan({
    entrypoints: [
      {
        kind: languageModelToolKind.kind,
        name: "count-todos",
        file: "/app/entrypoints/count-todos.language-model-tool.ts"
      }
    ],
    config,
    exportsOf: async () => ({ languageModelTool: countTodos })
  });
  assert.deepEqual(plan.bundledPlugins, ["com.intellij.mcpServer"]);
  assert.equal(plan.pluginXml.pointExtensions?.[0]?.plugin, "com.intellij.mcpServer");
  assert.match(
    plan.pluginXml.pointExtensions?.[0]?.xml.join("") ?? "",
    /<mcpToolsProvider implementation="[\w.]+HostMcpToolsProvider"/u
  );
  assert.deepEqual(plan.entryModule.features, ['languageModelToolsFeature({ "count-todos": languageModelTool0 })']);
  assert.deepEqual(JSON.parse(plan.hostProperties[LANGUAGE_MODEL_TOOLS_PROPERTY] ?? "[]"), [
    {
      provider: "count-todos",
      title: "count-todos",
      description: "Counts TODOs",
      properties: {
        text: {
          type: "string"
        },
        limit: {
          type: "number",
          default: 10
        }
      },
      required: ["text"],
      definitions: {}
    }
  ]);
  assert.ok(languageModelToolKind.pattern.test("count-todos.language-model-tool"));
});
