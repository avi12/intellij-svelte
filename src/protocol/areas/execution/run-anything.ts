import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Run Anything (Ctrl twice): the host sends `runAnythingSuggest` as the user types after a provider's prefix, and
 * `runAnythingRun` for the command the user picks or presses Enter on.
 */
export const RunAnythingMessageType = {
  RUN_ANYTHING_SUGGEST: "runAnythingSuggest",
  RUN_ANYTHING_RUN: "runAnythingRun"
} as const;

const runAnythingRequestSchema = z.object({
  provider: z.string().min(1),
  /** What the user typed after the prefix and its space. */
  text: z.string()
});

const suggestionSchema = z.object({
  /** The command, written after the prefix: what `run` is given when it is picked. */
  command: z.string().min(1),
  /** Grey text after the command. */
  description: z.string().min(1).optional()
});

/** The commands to offer for what was typed. */
export const runAnythingSuggestionsSchema = z.array(suggestionSchema);

/** A command Run Anything offers: what `run` is given, and a description shown after it. */
export type RunAnythingSuggestion = z.input<typeof suggestionSchema>;

const runAnythingRunSchema = z.object({
  provider: z.string().min(1),
  command: z.string()
});

/** What each message of this area carries and what answering it returns. */
export interface RunAnythingProtocolMap {
  [RunAnythingMessageType.RUN_ANYTHING_SUGGEST]: ProtocolWithReturn<
    z.infer<typeof runAnythingRequestSchema>,
    z.infer<typeof runAnythingSuggestionsSchema>
  >;
  [RunAnythingMessageType.RUN_ANYTHING_RUN]: ProtocolWithReturn<z.infer<typeof runAnythingRunSchema>, void>;
}

export const RUN_ANYTHING_SCHEMAS = {
  [RunAnythingMessageType.RUN_ANYTHING_SUGGEST]: {
    data: runAnythingRequestSchema,
    returns: runAnythingSuggestionsSchema
  },
  [RunAnythingMessageType.RUN_ANYTHING_RUN]: {
    data: runAnythingRunSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof RunAnythingProtocolMap, MessageSchemas>;
