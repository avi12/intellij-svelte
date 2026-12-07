import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * A version control of the plugin: the host asks for a root's changes, a file's content before them and its history,
 * and has a commit and an update made. Every answer carries `problem`, why it could not be given.
 */
export const VcsMessageType = {
  VCS_CHANGES: "vcsChanges",
  VCS_CONTENT_BEFORE: "vcsContentBefore",
  VCS_COMMIT: "vcsCommit",
  VCS_UPDATE: "vcsUpdate",
  VCS_HISTORY: "vcsHistory"
} as const;

/** What happened to a file since the last commit. */
export const VcsStatus = {
  ADDED: "added",
  MODIFIED: "modified",
  DELETED: "deleted",
  MOVED: "moved"
} as const;

/** One of `VcsStatus`'s values. */
export type VcsStatus = (typeof VcsStatus)[keyof typeof VcsStatus];

const changeSchema = z.object({
  path: z.string().min(1),
  status: z.enum(VcsStatus),
  /** Where a moved file was. */
  previousPath: z.string().min(1).nullable()
});

const revisionSchema = z.object({
  revision: z.string().min(1),
  author: z.string(),
  /** When it was committed, in milliseconds since 1970. */
  time: z.number(),
  message: z.string(),
  content: z.string().nullable()
});

const rootSchema = z.object({
  provider: z.string().min(1),
  /** The folder that holds the marker, with forward slashes. */
  root: z.string().min(1)
});

const fileSchema = rootSchema.extend({ path: z.string().min(1) });

const commitSchema = z.object({
  provider: z.string().min(1),
  message: z.string(),
  changes: z.array(changeSchema.extend({ root: z.string().min(1) })).readonly()
});

const problemSchema = z.object({ problem: z.string().nullable() });
const changesAnswerSchema = problemSchema.extend({ changes: z.array(changeSchema).readonly() });
const contentAnswerSchema = problemSchema.extend({ content: z.string().nullable() });
const updateAnswerSchema = problemSchema.extend({ files: z.array(z.string()).readonly() });
const historyAnswerSchema = problemSchema.extend({ revisions: z.array(revisionSchema).readonly() });

/** What each message of this area carries and what answering it returns. */
export interface VcsProtocolMap {
  [VcsMessageType.VCS_CHANGES]: ProtocolWithReturn<z.infer<typeof rootSchema>, z.infer<typeof changesAnswerSchema>>;
  [VcsMessageType.VCS_CONTENT_BEFORE]: ProtocolWithReturn<
    z.infer<typeof fileSchema>,
    z.infer<typeof contentAnswerSchema>
  >;
  [VcsMessageType.VCS_COMMIT]: ProtocolWithReturn<z.infer<typeof commitSchema>, z.infer<typeof problemSchema>>;
  [VcsMessageType.VCS_UPDATE]: ProtocolWithReturn<z.infer<typeof rootSchema>, z.infer<typeof updateAnswerSchema>>;
  [VcsMessageType.VCS_HISTORY]: ProtocolWithReturn<z.infer<typeof fileSchema>, z.infer<typeof historyAnswerSchema>>;
}

export const VCS_SCHEMAS = {
  [VcsMessageType.VCS_CHANGES]: {
    data: rootSchema,
    returns: changesAnswerSchema
  },
  [VcsMessageType.VCS_CONTENT_BEFORE]: {
    data: fileSchema,
    returns: contentAnswerSchema
  },
  [VcsMessageType.VCS_COMMIT]: {
    data: commitSchema,
    returns: problemSchema
  },
  [VcsMessageType.VCS_UPDATE]: {
    data: rootSchema,
    returns: updateAnswerSchema
  },
  [VcsMessageType.VCS_HISTORY]: {
    data: fileSchema,
    returns: historyAnswerSchema
  }
} as const satisfies Record<keyof VcsProtocolMap, MessageSchemas>;
