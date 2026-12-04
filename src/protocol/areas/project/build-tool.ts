import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Build tools: the app sends `setBuildTools` as it runs; the host sends `reloadBuildTool` when one must reload. */
export const BuildToolMessageType = {
  SET_BUILD_TOOLS: "setBuildTools",
  RELOAD_BUILD_TOOL: "reloadBuildTool"
} as const;

const buildToolSchema = z.object({
  provider: z.string().min(1),
  name: z.string().min(1),
  settingsFiles: z.array(z.string().min(1))
});

const toolsSchema = z.object({ tools: z.array(buildToolSchema) });

const reloadSchema = z.object({
  provider: z.string().min(1),
  projectPath: z.string().min(1),
  isExplicit: z.boolean()
});

/** What `reload` of a build tool is given: the project's folder, and whether the user asked for the reload. */
export type BuildReload = Omit<z.infer<typeof reloadSchema>, "provider">;

/** What each message of this area carries and what answering it returns. */
export interface BuildToolProtocolMap {
  [BuildToolMessageType.SET_BUILD_TOOLS]: ProtocolWithReturn<z.infer<typeof toolsSchema>, void>;
  [BuildToolMessageType.RELOAD_BUILD_TOOL]: ProtocolWithReturn<z.infer<typeof reloadSchema>, void>;
}

export const BUILD_TOOL_SCHEMAS = {
  [BuildToolMessageType.SET_BUILD_TOOLS]: {
    data: toolsSchema,
    returns: nothingSchema
  },
  [BuildToolMessageType.RELOAD_BUILD_TOOL]: {
    data: reloadSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof BuildToolProtocolMap, MessageSchemas>;
