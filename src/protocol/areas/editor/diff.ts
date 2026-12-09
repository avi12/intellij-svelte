import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The diff and merge viewers of the IDE: the app sends `showDiff` and `showMerge`. */
export const DiffMessageType = {
  SHOW_DIFF: "showDiff",
  SHOW_MERGE: "showMerge"
} as const;

/** One side of a comparison: the text itself, or a file to read. */
const diffSourceSchema = z.union([z.string(), z.object({ path: z.string().min(1) }).strict()]);

const sharedShape = {
  title: z.string().optional(),
  /** A name like `a.json` that chooses the highlighting of text sides. */
  fileName: z.string().optional()
};

const showDiffSchema = z.object({
  ...sharedShape,
  original: diffSourceSchema,
  modified: diffSourceSchema,
  originalTitle: z.string().optional(),
  modifiedTitle: z.string().optional()
});

const showMergeSchema = z.object({
  ...sharedShape,
  /** The common ancestor of the two sides. */
  base: diffSourceSchema,
  ours: diffSourceSchema,
  theirs: diffSourceSchema
});

const mergedSchema = z.object({
  /** The text the user accepted, or null when they cancelled. */
  result: z.string().nullable()
});

/** What `showDiff` compares: two texts or files. */
export type DiffRequest = z.input<typeof showDiffSchema>;

/** What `showMerge` merges: the ancestor and both sides. */
export type MergeRequest = z.input<typeof showMergeSchema>;

/** What each message of this area carries and what answering it returns. */
export interface DiffProtocolMap {
  [DiffMessageType.SHOW_DIFF]: ProtocolWithReturn<DiffRequest, void>;
  [DiffMessageType.SHOW_MERGE]: ProtocolWithReturn<MergeRequest, z.infer<typeof mergedSchema>>;
}

export const DIFF_SCHEMAS = {
  [DiffMessageType.SHOW_DIFF]: {
    data: showDiffSchema,
    returns: nothingSchema
  },
  [DiffMessageType.SHOW_MERGE]: {
    data: showMergeSchema,
    returns: mergedSchema
  }
} as const satisfies Record<keyof DiffProtocolMap, MessageSchemas>;
