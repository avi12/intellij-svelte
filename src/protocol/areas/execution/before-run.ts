import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Before-run tasks: the host sends `beforeRunTask` before it starts a configuration that lists the task. */
export const BeforeRunMessageType = {
  BEFORE_RUN_TASK: "beforeRunTask"
} as const;

const beforeRunRequestSchema = z.object({
  provider: z.string().min(1),
  /** The name of the configuration about to start. */
  configurationName: z.string(),
  projectPath: z.string().nullable()
});

/** Why the run may not start, or null when it may. */
const beforeRunAnswerSchema = z.object({ problem: z.string().nullable() });

/** What each message of this area carries and what answering it returns. */
export interface BeforeRunProtocolMap {
  [BeforeRunMessageType.BEFORE_RUN_TASK]: ProtocolWithReturn<
    z.infer<typeof beforeRunRequestSchema>,
    z.infer<typeof beforeRunAnswerSchema>
  >;
}

export const BEFORE_RUN_SCHEMAS = {
  [BeforeRunMessageType.BEFORE_RUN_TASK]: {
    data: beforeRunRequestSchema,
    returns: beforeRunAnswerSchema
  }
} as const satisfies Record<keyof BeforeRunProtocolMap, MessageSchemas>;
