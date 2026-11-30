import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Progress: the app sends the first three; the host sends `progressCancelled` when the user presses Cancel. */
export const ProgressMessageType = {
  START_PROGRESS: "startProgress",
  REPORT_PROGRESS: "reportProgress",
  END_PROGRESS: "endProgress",
  PROGRESS_CANCELLED: "progressCancelled"
} as const;

/**
 * Where a progress is shown, as the progress `Task` of the IntelliJ Platform decides it.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/background-processes.html
 */
export const ProgressLocation = {
  /** A background task: a bar in the status bar, which the user may open into a popup. */
  STATUS_BAR: "statusBar",
  /** A modal dialog that blocks the IDE until the work ends. */
  MODAL: "modal"
} as const;

/** One of `ProgressLocation`'s values. */
export type ProgressLocation = (typeof ProgressLocation)[keyof typeof ProgressLocation];

const progressIdSchema = z.object({ progressId: nonNegativeSchema });

/** A progress to show, numbered by the sender so its reports and its cancel can be told apart. */
const startProgressSchema = progressIdSchema.extend({
  title: z.string().min(1),
  location: z.enum(ProgressLocation),
  isCancellable: z.boolean()
});

/** How far the work is (a share from 0 to 1) and what it is doing; a part left out keeps what it had. */
const reportProgressSchema = progressIdSchema.extend({
  value: z.number().min(0).max(1).optional(),
  message: z.string().optional()
});

/** The work ended; `notice`, when given, is shown as a balloon. */
const endProgressSchema = progressIdSchema.extend({ notice: z.string().min(1).optional() });

/** The payload that shows a progress. */
type StartProgress = z.infer<typeof startProgressSchema>;
/** The payload that moves a progress. */
export type ReportProgress = z.infer<typeof reportProgressSchema>;
/** The payload that ends a progress. */
type EndProgress = z.infer<typeof endProgressSchema>;
/** The payload naming one progress, by the number its sender gave it. */
type ProgressId = z.infer<typeof progressIdSchema>;

/** What each message of this area carries and what answering it returns. */
export interface ProgressProtocolMap {
  [ProgressMessageType.START_PROGRESS]: ProtocolWithReturn<StartProgress, void>;
  [ProgressMessageType.REPORT_PROGRESS]: ProtocolWithReturn<ReportProgress, void>;
  [ProgressMessageType.END_PROGRESS]: ProtocolWithReturn<EndProgress, void>;
  [ProgressMessageType.PROGRESS_CANCELLED]: ProtocolWithReturn<ProgressId, void>;
}

export const PROGRESS_SCHEMAS = {
  [ProgressMessageType.START_PROGRESS]: {
    data: startProgressSchema,
    returns: nothingSchema
  },
  [ProgressMessageType.REPORT_PROGRESS]: {
    data: reportProgressSchema,
    returns: nothingSchema
  },
  [ProgressMessageType.END_PROGRESS]: {
    data: endProgressSchema,
    returns: nothingSchema
  },
  [ProgressMessageType.PROGRESS_CANCELLED]: {
    data: progressIdSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof ProgressProtocolMap, MessageSchemas>;
