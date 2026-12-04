import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.downloads. */
export const DownloadsMessageType = {
  START_TRANSFER: "startTransfer",
  STOP_TRANSFER: "stopTransfer",
  TRANSFER_EVENT: "transferEvent",
  CHOOSE_DOWNLOAD_PATH: "chooseDownloadPath",
  OPEN_DOWNLOAD: "openDownload",
  SHOW_DOWNLOAD: "showDownload"
} as const;

/** What the host says about a transfer. */
export const TransferPhase = {
  RESPONSE: "response",
  PROGRESS: "progress",
  DONE: "done",
  FAILED: "failed",
  /** The app asked it to stop, and the file is closed. */
  STOPPED: "stopped",
  /** The user cancelled it in the IDE's progress. */
  CANCELED: "canceled"
} as const;

/** Why a transfer failed, as far as the host can tell. */
export const TransferFailure = {
  HTTP: "http",
  TIMEOUT: "timeout",
  NETWORK: "network",
  FILE: "file",
  ACCESS_DENIED: "accessDenied"
} as const;

/** One of `TransferFailure`'s values. */
export type TransferFailure = (typeof TransferFailure)[keyof typeof TransferFailure];

const transferIdSchema = z.object({ transferId: nonNegativeSchema });

/** One request the host writes into `path`, from byte `offset` on. */
const startTransferSchema = transferIdSchema.extend({
  title: z.string(),
  url: z.string(),
  path: z.string(),
  method: z.string(),
  headers: z.array(
    z.object({
      name: z.string(),
      value: z.string()
    })
  ),
  body: optionalTextSchema,
  offset: nonNegativeSchema,
  connectTimeout: nonNegativeSchema.optional(),
  readTimeout: nonNegativeSchema.optional(),
  redirectLimit: nonNegativeSchema.optional(),
  useProxy: z.boolean().optional(),
  forceHttps: z.boolean().optional()
});

const transferEventSchema = z.discriminatedUnion("phase", [
  transferIdSchema.extend({
    phase: z.literal(TransferPhase.RESPONSE),
    status: nonNegativeSchema,
    finalUrl: z.string(),
    mime: optionalTextSchema,
    contentDisposition: optionalTextSchema,
    /** The length of this response's body, or -1. */
    contentLength: z.int().min(-1),
    acceptsRanges: z.boolean(),
    validator: optionalTextSchema
  }),
  transferIdSchema.extend({
    phase: z.enum([TransferPhase.PROGRESS, TransferPhase.DONE]),
    bytesReceived: nonNegativeSchema
  }),
  transferIdSchema.extend({
    phase: z.literal(TransferPhase.FAILED),
    failure: z.enum(TransferFailure),
    status: nonNegativeSchema
  }),
  transferIdSchema.extend({ phase: z.enum([TransferPhase.STOPPED, TransferPhase.CANCELED]) })
]);

const pathSchema = z.object({ path: z.string() });

/** The payload that starts a transfer. */
export type StartTransfer = z.infer<typeof startTransferSchema>;
/** The payload naming one transfer. */
type TransferId = z.infer<typeof transferIdSchema>;
/** The payload naming a file or folder. */
type FilePath = z.infer<typeof pathSchema>;
/** The payload of what happened to a transfer. */
export type TransferEvent = z.infer<typeof transferEventSchema>;

/** What each message of this area carries and what answering it returns. */
export interface DownloadsProtocolMap {
  [DownloadsMessageType.START_TRANSFER]: ProtocolWithReturn<StartTransfer, void>;
  [DownloadsMessageType.STOP_TRANSFER]: ProtocolWithReturn<TransferId, void>;
  [DownloadsMessageType.TRANSFER_EVENT]: ProtocolWithReturn<TransferEvent, void>;
  [DownloadsMessageType.CHOOSE_DOWNLOAD_PATH]: ProtocolWithReturn<FilePath, string | null>;
  [DownloadsMessageType.OPEN_DOWNLOAD]: ProtocolWithReturn<FilePath, void>;
  [DownloadsMessageType.SHOW_DOWNLOAD]: ProtocolWithReturn<FilePath, void>;
}

export const DOWNLOADS_SCHEMAS = {
  [DownloadsMessageType.START_TRANSFER]: {
    data: startTransferSchema,
    returns: nothingSchema
  },
  [DownloadsMessageType.STOP_TRANSFER]: {
    data: transferIdSchema,
    returns: nothingSchema
  },
  [DownloadsMessageType.TRANSFER_EVENT]: {
    data: transferEventSchema,
    returns: nothingSchema
  },
  [DownloadsMessageType.CHOOSE_DOWNLOAD_PATH]: {
    data: pathSchema,
    returns: optionalTextSchema
  },
  [DownloadsMessageType.OPEN_DOWNLOAD]: {
    data: pathSchema,
    returns: nothingSchema
  },
  [DownloadsMessageType.SHOW_DOWNLOAD]: {
    data: pathSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof DownloadsProtocolMap, MessageSchemas>;
