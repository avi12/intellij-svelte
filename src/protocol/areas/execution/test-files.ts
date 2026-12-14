import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Go to Test and Create Test: the host sends `relatedTestFiles` for Navigate > Test (or Test Subject from a test), and
 * `createTest` when the user picks Create New Test.
 */
export const TestFilesMessageType = {
  RELATED_TEST_FILES: "relatedTestFiles",
  CREATE_TEST: "createTest"
} as const;

const testFileRequestSchema = z.object({
  provider: z.string().min(1),
  /** The absolute path of the file the editor shows, with forward slashes. */
  path: z.string().min(1),
  /** Whether that file is a test, as the provider's `testPatterns` say: then its subjects are asked for. */
  isTest: z.boolean()
});

/** Absolute paths, or paths relative to the asked file's folder. */
export const relatedTestFilesSchema = z.array(z.string().min(1));

const createTestRequestSchema = testFileRequestSchema.omit({ isTest: true });

/** The test to write: where (absolute, or relative to the subject's folder) and what. */
const createdTestSchema = z.object({
  path: z.string().min(1),
  text: z.string()
});

/** A new test, or null when the provider makes none for this file. */
export const createdTestAnswerSchema = createdTestSchema.nullable();

/** A test file `createTest` writes: where, and its text. */
export type CreatedTest = z.input<typeof createdTestSchema>;

/** What each message of this area carries and what answering it returns. */
export interface TestFilesProtocolMap {
  [TestFilesMessageType.RELATED_TEST_FILES]: ProtocolWithReturn<
    z.infer<typeof testFileRequestSchema>,
    z.infer<typeof relatedTestFilesSchema>
  >;
  [TestFilesMessageType.CREATE_TEST]: ProtocolWithReturn<
    z.infer<typeof createTestRequestSchema>,
    z.infer<typeof createdTestAnswerSchema>
  >;
}

export const TEST_FILES_SCHEMAS = {
  [TestFilesMessageType.RELATED_TEST_FILES]: {
    data: testFileRequestSchema,
    returns: relatedTestFilesSchema
  },
  [TestFilesMessageType.CREATE_TEST]: {
    data: createTestRequestSchema,
    returns: createdTestAnswerSchema
  }
} as const satisfies Record<keyof TestFilesProtocolMap, MessageSchemas>;
