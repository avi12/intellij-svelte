import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { LanguageModelToolOptions, ToolResult } from "#src/pipeline/kinds/platform/language-model-tool.js";
import { LanguageModelToolsMessageType, toolResultSchema } from "#src/protocol/areas/platform/language-model-tools.js";

type Tool = Pick<LanguageModelToolOptions, "inputSchema" | "run">;

const JSON_INDENT = 2;

function failed(text: string) {
  return toolResultSchema.parse({
    text,
    isError: true
  });
}

function answerOf(result: ToolResult) {
  if (typeof result === "object") {
    // Through JSON, so what the agent gets as structured content is what the text says
    const text = JSON.stringify(result, null, JSON_INDENT);
    return toolResultSchema.parse({
      text,
      structured: JSON.parse(text)
    });
  }

  return toolResultSchema.parse({ text: result ?? "" });
}

async function invoke({ tool, input }: { tool: Tool; input: Readonly<Record<string, unknown>> }) {
  const { inputSchema } = tool;
  const checked = inputSchema instanceof z.ZodObject ? inputSchema.safeParse(input) : null;
  if (checked?.success === false) {
    return failed(`The arguments do not match the tool's input schema:\n${z.prettifyError(checked.error)}`);
  }

  try {
    return answerOf(await tool.run({ input: checked?.data ?? input }));
  } catch (error) {
    return failed(error instanceof Error ? error.message : String(error));
  }
}

/**
 * Answers the IDE's MCP server with the plugin's tools: each call's arguments are checked against the tool's zod
 * `inputSchema`, then given to its `run`. A mismatch or a throw is answered as a failed call the agent reads.
 *
 * @example
 * runPlugin({ features: [languageModelToolsFeature({ "find-todos": { description: "Lists TODOs", run: listTodos } })] });
 * // an agent connected to the IDE's MCP server can now call find-todos
 * @param tools - What each `<name>.language-model-tool.ts` exports, by its name.
 * @returns The feature `runPlugin` attaches.
 */
export function languageModelToolsFeature(tools: Readonly<Record<string, Tool>>) {
  return ({ link, connected }: PluginFeatureContext) =>
    link.onMessage(LanguageModelToolsMessageType.INVOKE_LANGUAGE_MODEL_TOOL, async ({ data: { provider, input } }) => {
      await connected;
      const tool = tools[provider];
      return tool === undefined
        ? failed(`The plugin has no tool named "${provider}"`)
        : invoke({
            tool,
            input
          });
    });
}
