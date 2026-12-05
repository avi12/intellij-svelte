import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** VCS log columns: the host sends `logColumnValues` with the commits whose cells the Log is about to show. */
export const LogColumnMessageType = {
  LOG_COLUMN_VALUES: "logColumnValues"
} as const;

const logCommitSchema = z.object({
  hash: z.string().min(1),
  /** The repository's folder, with forward slashes. */
  root: z.string(),
  author: z.string(),
  email: z.string(),
  subject: z.string(),
  /** When it was committed, in milliseconds since 1970. */
  time: z.number()
});

/** A commit of the VCS Log, as a column's `values` is given it. */
export type LogCommit = z.infer<typeof logCommitSchema>;

const logColumnRequestSchema = z.object({
  provider: z.string().min(1),
  commits: z.array(logCommitSchema).readonly()
});

/** One cell per commit, in their order; null is an empty cell. */
export const logColumnValuesSchema = z.array(z.string().nullable()).readonly();

/** What each message of this area carries and what answering it returns. */
export interface LogColumnProtocolMap {
  [LogColumnMessageType.LOG_COLUMN_VALUES]: ProtocolWithReturn<
    z.infer<typeof logColumnRequestSchema>,
    z.infer<typeof logColumnValuesSchema>
  >;
}

export const LOG_COLUMN_SCHEMAS = {
  [LogColumnMessageType.LOG_COLUMN_VALUES]: {
    data: logColumnRequestSchema,
    returns: logColumnValuesSchema
  }
} as const satisfies Record<keyof LogColumnProtocolMap, MessageSchemas>;
