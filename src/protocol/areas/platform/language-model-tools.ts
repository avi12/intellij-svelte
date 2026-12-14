import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Language model tools: the host sends `invokeLanguageModelTool` when an agent calls a tool of the plugin over MCP. */
export const LanguageModelToolsMessageType = {
  INVOKE_LANGUAGE_MODEL_TOOL: "invokeLanguageModelTool"
} as const;

const invokeToolSchema = z.object({
  /** The tool's name: its entrypoint's `<name>`. */
  provider: z.string(),
  /** The arguments the agent sent, before the tool's `inputSchema` checks them. */
  input: z.record(z.string(), z.json())
});

/** What a tool answers: text for the agent, the same as JSON when it returned an object, and whether it failed. */
export const toolResultSchema = z.object({
  text: z.string(),
  structured: z.record(z.string(), z.json()).nullable().default(null),
  isError: z.boolean().default(false)
});

/** What each message of this area carries and what answering it returns. */
export interface LanguageModelToolsProtocolMap {
  [LanguageModelToolsMessageType.INVOKE_LANGUAGE_MODEL_TOOL]: ProtocolWithReturn<
    z.infer<typeof invokeToolSchema>,
    z.infer<typeof toolResultSchema>
  >;
}

export const LANGUAGE_MODEL_TOOLS_SCHEMAS = {
  [LanguageModelToolsMessageType.INVOKE_LANGUAGE_MODEL_TOOL]: {
    data: invokeToolSchema,
    returns: toolResultSchema
  }
} as const satisfies Record<keyof LanguageModelToolsProtocolMap, MessageSchemas>;
