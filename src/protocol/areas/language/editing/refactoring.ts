import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { positionRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import { renameAnswerSchema } from "#src/protocol/areas/language/editing/rename.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The refactorings, each named after the function of the entrypoint that answers. */
export const RefactoringAction = {
  EXTRACT_VARIABLE: "extractVariable",
  EXTRACT_METHOD: "extractMethod",
  INTRODUCE_CONSTANT: "introduceConstant",
  INLINE: "inline",
  MOVE: "move",
  CHANGE_SIGNATURE: "changeSignature"
} as const;

/** Refactorings: the host sends `refactor` on Extract, Introduce Constant, Inline, Move or Change Signature. */
export const RefactoringMessageType = {
  REFACTOR: "refactor"
} as const;

const refactoringRequestSchema = positionRequestSchema.extend({
  ...textRangeSchema.shape,
  action: z.enum(RefactoringAction),
  /** What the user typed: a name, the destination of a move or the new signature. Empty for inline. */
  name: z.string()
});

/** What each message of this area carries and what answering it returns. */
export interface RefactoringProtocolMap {
  [RefactoringMessageType.REFACTOR]: ProtocolWithReturn<
    z.infer<typeof refactoringRequestSchema>,
    z.infer<typeof renameAnswerSchema>
  >;
}

export const REFACTORING_SCHEMAS = {
  [RefactoringMessageType.REFACTOR]: {
    data: refactoringRequestSchema,
    returns: renameAnswerSchema
  }
} as const satisfies Record<keyof RefactoringProtocolMap, MessageSchemas>;
