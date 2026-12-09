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
  VCS_HISTORY: "vcsHistory",
  VCS_ROLLBACK: "vcsRollback",
  VCS_ANNOTATE: "vcsAnnotate",
  VCS_LOG: "vcsLog",
  VCS_LOG_CHANGES: "vcsLogChanges"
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

/** What a name in the log points at. */
export const VcsRefKind = {
  HEAD: "head",
  BRANCH: "branch",
  REMOTE: "remote",
  TAG: "tag"
} as const;

/** One of `VcsRefKind`'s values. */
export type VcsRefKind = (typeof VcsRefKind)[keyof typeof VcsRefKind];

const lineSchema = z.object({
  revision: z.string().min(1),
  author: z.string(),
  time: z.number(),
  message: z.string()
});

const commitDetailsSchema = z.object({
  id: z.string().min(1),
  parents: z.array(z.string().min(1)).readonly(),
  author: z.string(),
  email: z.string(),
  time: z.number(),
  message: z.string(),
  refs: z
    .array(
      z.object({
        name: z.string().min(1),
        type: z.enum(VcsRefKind)
      })
    )
    .readonly()
});

const commitChangeSchema = changeSchema.extend({
  before: z.string().nullable(),
  after: z.string().nullable()
});

const logCommitSchema = rootSchema.extend({ id: z.string().min(1) });
const rollbackSchema = commitSchema.omit({ message: true });
const annotateAnswerSchema = problemSchema.extend({ lines: z.array(lineSchema).readonly() });
const logAnswerSchema = problemSchema.extend({ commits: z.array(commitDetailsSchema).readonly() });
const logChangesAnswerSchema = problemSchema.extend({ changes: z.array(commitChangeSchema).readonly() });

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
  [VcsMessageType.VCS_ROLLBACK]: ProtocolWithReturn<z.infer<typeof rollbackSchema>, z.infer<typeof problemSchema>>;
  [VcsMessageType.VCS_ANNOTATE]: ProtocolWithReturn<z.infer<typeof fileSchema>, z.infer<typeof annotateAnswerSchema>>;
  [VcsMessageType.VCS_LOG]: ProtocolWithReturn<z.infer<typeof rootSchema>, z.infer<typeof logAnswerSchema>>;
  [VcsMessageType.VCS_LOG_CHANGES]: ProtocolWithReturn<
    z.infer<typeof logCommitSchema>,
    z.infer<typeof logChangesAnswerSchema>
  >;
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
  },
  [VcsMessageType.VCS_ROLLBACK]: {
    data: rollbackSchema,
    returns: problemSchema
  },
  [VcsMessageType.VCS_ANNOTATE]: {
    data: fileSchema,
    returns: annotateAnswerSchema
  },
  [VcsMessageType.VCS_LOG]: {
    data: rootSchema,
    returns: logAnswerSchema
  },
  [VcsMessageType.VCS_LOG_CHANGES]: {
    data: logCommitSchema,
    returns: logChangesAnswerSchema
  }
} as const satisfies Record<keyof VcsProtocolMap, MessageSchemas>;
