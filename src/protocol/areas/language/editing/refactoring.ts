import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { renameAnswerSchema } from "#src/protocol/areas/language/editing/rename.js";
import { positionRequestSchema, textRangeSchema } from "#src/protocol/areas/language/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The refactorings, each named after the function of the entrypoint that answers. */
export const RefactoringAction = {
  EXTRACT_VARIABLE: "extractVariable",
  EXTRACT_METHOD: "extractMethod",
  INTRODUCE_CONSTANT: "introduceConstant",
  INLINE: "inline"
} as const;

/** Refactorings: the host sends `refactor` on Extract Variable, Extract Method, Introduce Constant or Inline. */
export const RefactoringMessageType = {
  REFACTOR: "refactor"
} as const;

const refactoringRequestSchema = positionRequestSchema.extend({
  ...textRangeSchema.shape,
  action: z.enum(RefactoringAction),
  /** The name the user typed, for the extractions. */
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
