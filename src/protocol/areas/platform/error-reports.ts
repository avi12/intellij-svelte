import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Error reports: the host sends `submitErrorReport` when the user reports an error of the plugin from the IDE. */
export const ErrorReportsMessageType = {
  SUBMIT_ERROR_REPORT: "submitErrorReport"
} as const;

const errorReportRequestSchema = z.object({
  /** The error's message, as the IDE's error list shows it. */
  message: z.string(),
  /** The error's stack trace, every cause included. */
  stack: z.string(),
  /** What the user wrote about what they were doing; empty when they wrote nothing. */
  comment: z.string(),
  pluginVersion: z.string(),
  /** The IDE's name and full version, as `WebStorm 2026.3 (WS-263.1234)`. */
  ideVersion: z.string()
});

/** Where the report went: a page the IDE links to, and a line it shows. */
export const errorReportAnswerSchema = z.object({
  url: z.url().nullable().default(null),
  message: z.string().nullable().default(null)
});

/** An error the user reports, as `submit` is given it. */
export type ErrorReport = z.infer<typeof errorReportRequestSchema>;

/** What `submit` may return: where the report can be seen, and a line the IDE shows. */
export type SubmittedErrorReport = z.input<typeof errorReportAnswerSchema>;

/** What each message of this area carries and what answering it returns. */
export interface ErrorReportsProtocolMap {
  [ErrorReportsMessageType.SUBMIT_ERROR_REPORT]: ProtocolWithReturn<
    z.infer<typeof errorReportRequestSchema>,
    z.infer<typeof errorReportAnswerSchema>
  >;
}

export const ERROR_REPORTS_SCHEMAS = {
  [ErrorReportsMessageType.SUBMIT_ERROR_REPORT]: {
    data: errorReportRequestSchema,
    returns: errorReportAnswerSchema
  }
} as const satisfies Record<keyof ErrorReportsProtocolMap, MessageSchemas>;
