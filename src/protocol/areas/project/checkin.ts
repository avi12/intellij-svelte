import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Check-in handlers: the host sends `beforeCheckin` while a commit is checked, and `checkinFinished` after it. */
export const CheckinMessageType = {
  BEFORE_CHECKIN: "beforeCheckin",
  CHECKIN_FINISHED: "checkinFinished"
} as const;

const commitSchema = z.object({
  provider: z.string().min(1),
  message: z.string(),
  files: z.array(z.string().min(1))
});

const verdictSchema = z.object({ problem: z.string().nullable() });

const finishedSchema = commitSchema.extend({ isSuccessful: z.boolean() });

/** A commit as a check sees it: its message and the absolute paths of the files in it. */
export type CheckinCommit = Omit<z.infer<typeof commitSchema>, "provider">;

/** What each message of this area carries and what answering it returns. */
export interface CheckinProtocolMap {
  [CheckinMessageType.BEFORE_CHECKIN]: ProtocolWithReturn<z.infer<typeof commitSchema>, z.infer<typeof verdictSchema>>;
  [CheckinMessageType.CHECKIN_FINISHED]: ProtocolWithReturn<z.infer<typeof finishedSchema>, void>;
}

export const CHECKIN_SCHEMAS = {
  [CheckinMessageType.BEFORE_CHECKIN]: {
    data: commitSchema,
    returns: verdictSchema
  },
  [CheckinMessageType.CHECKIN_FINISHED]: {
    data: finishedSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof CheckinProtocolMap, MessageSchemas>;
