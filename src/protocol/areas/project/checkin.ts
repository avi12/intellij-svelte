import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Check-in handlers: the host sends `beforeCheckin` while a commit is checked, `checkinFinished` after it, and
 * `commitMessage` when the commit dialog asks for a message to start from.
 */
export const CheckinMessageType = {
  BEFORE_CHECKIN: "beforeCheckin",
  CHECKIN_FINISHED: "checkinFinished",
  COMMIT_MESSAGE: "commitMessage"
} as const;

const commitSchema = z.object({
  provider: z.string().min(1),
  message: z.string(),
  files: z.array(z.string().min(1))
});

const verdictSchema = z.object({ problem: z.string().nullable() });

const finishedSchema = commitSchema.extend({ isSuccessful: z.boolean() });

const messageRequestSchema = z.object({
  provider: z.string().min(1),
  /** The name of the changelist the message is for, as the Commit tool window shows it. */
  changeList: z.string(),
  files: z.array(z.string().min(1))
});

const commitMessageSchema = z.object({ message: z.string().nullable() });

/** What a `commitMessage` is given: the changelist being committed and the absolute paths of its files. */
export type CommitMessageRequest = Omit<z.infer<typeof messageRequestSchema>, "provider">;

/** A commit as a check sees it: its message and the absolute paths of the files in it. */
export type CheckinCommit = Omit<z.infer<typeof commitSchema>, "provider">;

/** What each message of this area carries and what answering it returns. */
export interface CheckinProtocolMap {
  [CheckinMessageType.BEFORE_CHECKIN]: ProtocolWithReturn<z.infer<typeof commitSchema>, z.infer<typeof verdictSchema>>;
  [CheckinMessageType.CHECKIN_FINISHED]: ProtocolWithReturn<z.infer<typeof finishedSchema>, void>;
  [CheckinMessageType.COMMIT_MESSAGE]: ProtocolWithReturn<
    z.infer<typeof messageRequestSchema>,
    z.infer<typeof commitMessageSchema>
  >;
}

export const CHECKIN_SCHEMAS = {
  [CheckinMessageType.BEFORE_CHECKIN]: {
    data: commitSchema,
    returns: verdictSchema
  },
  [CheckinMessageType.CHECKIN_FINISHED]: {
    data: finishedSchema,
    returns: nothingSchema
  },
  [CheckinMessageType.COMMIT_MESSAGE]: {
    data: messageRequestSchema,
    returns: commitMessageSchema
  }
} as const satisfies Record<keyof CheckinProtocolMap, MessageSchemas>;
