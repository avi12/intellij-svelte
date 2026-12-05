import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import {
  PrintColorType,
  PrintDuplexType,
  PrinterSource,
  PrintJobStatus,
  PrintOrientationType
} from "#src/web-apis/printing/enums.js";

/** The messages of chrome.printing; the app sends them all. */
export const PrintingMessageType = {
  LIST_PRINTERS: "listPrinters",
  SUBMIT_PRINT_JOB: "submitPrintJob"
} as const;

const printerSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  uri: z.string(),
  source: z.enum(PrinterSource),
  isDefault: z.boolean(),
  recentlyUsedRank: z.null()
});
const jobSchema = z.object({
  printerId: z.string().min(1),
  title: z.string(),
  contentType: z.string().min(1),
  document: z.string(),
  copies: nonNegativeSchema,
  color: z.enum(PrintColorType).nullable(),
  duplex: z.enum(PrintDuplexType).nullable(),
  orientation: z.enum(PrintOrientationType).nullable(),
  widthMicrons: nonNegativeSchema.nullable(),
  heightMicrons: nonNegativeSchema.nullable(),
  isCollated: z.boolean().nullable()
});
const submittedSchema = z.object({
  status: z.enum(PrintJobStatus),
  jobId: z.string().nullable(),
  failure: z.string().nullable()
});

/** A printer of the machine, as `chrome.printing.getPrinters` gives it. */
export type Printer = z.infer<typeof printerSchema>;

/** What each message of this area carries and what answering it returns. */
export interface PrintingProtocolMap {
  [PrintingMessageType.LIST_PRINTERS]: ProtocolWithReturn<void, Printer[]>;
  [PrintingMessageType.SUBMIT_PRINT_JOB]: ProtocolWithReturn<
    z.infer<typeof jobSchema>,
    z.infer<typeof submittedSchema>
  >;
}

export const PRINTING_SCHEMAS = {
  [PrintingMessageType.LIST_PRINTERS]: {
    data: nothingSchema,
    returns: z.array(printerSchema)
  },
  [PrintingMessageType.SUBMIT_PRINT_JOB]: {
    data: jobSchema,
    returns: submittedSchema
  }
} as const satisfies Record<keyof PrintingProtocolMap, MessageSchemas>;
