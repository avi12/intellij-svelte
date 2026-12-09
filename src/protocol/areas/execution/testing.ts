import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Tests: the host asks the app to turn a test runner's output into the results tree's messages (`readTestOutput`), and
 * the tests of the plugin itself act on a real editor (`ideTestStep`).
 */
export const TestingMessageType = {
  READ_TEST_OUTPUT: "readTestOutput",
  IDE_TEST_STEP: "ideTestStep"
} as const;

/** What a test of the plugin asks of an editor. */
export const IdeTestStep = {
  OPEN: "open",
  TYPE: "type",
  ACTION: "action",
  COMPLETE: "complete",
  COMPLETIONS: "completions",
  HIGHLIGHTS: "highlights",
  GUTTERS: "gutters",
  CLOSE: "close",
  EXIT: "exit"
} as const;

/** One of `IdeTestStep`. */
export type IdeTestStep = (typeof IdeTestStep)[keyof typeof IdeTestStep];

const testOutputRequestSchema = z.object({
  type: z.string().min(1),
  options: z.record(z.string(), z.json()),
  projectPath: z.string().nullable(),
  /** Which run this output is of: the reporter is kept for it until `isDone`. */
  run: z.string().min(1),
  text: z.string(),
  isDone: z.boolean()
});

const testOutputSchema = z.object({ output: z.string() });

const ideTestStepSchema = z.object({
  step: z.enum(IdeTestStep),
  path: z.string().optional(),
  text: z.string().optional(),
  offset: z.number().int().nonnegative().optional(),
  id: z.string().optional()
});

const ideTestItemSchema = z.object({
  message: z.string(),
  severity: z.string().optional(),
  start: z.number().int(),
  end: z.number().int().optional()
});

const ideTestAnswerSchema = z.object({ items: z.array(z.union([z.string(), ideTestItemSchema])) }).nullable();

type TestOutputRequest = z.infer<typeof testOutputRequestSchema>;
type TestOutput = z.infer<typeof testOutputSchema>;
type IdeTestStepRequest = z.infer<typeof ideTestStepSchema>;
type IdeTestAnswer = z.infer<typeof ideTestAnswerSchema>;

/** What each message of this area carries and what answering it returns. */
export interface TestingProtocolMap {
  [TestingMessageType.READ_TEST_OUTPUT]: ProtocolWithReturn<TestOutputRequest, TestOutput>;
  [TestingMessageType.IDE_TEST_STEP]: ProtocolWithReturn<IdeTestStepRequest, IdeTestAnswer>;
}

export const TESTING_SCHEMAS = {
  [TestingMessageType.READ_TEST_OUTPUT]: {
    data: testOutputRequestSchema,
    returns: testOutputSchema
  },
  [TestingMessageType.IDE_TEST_STEP]: {
    data: ideTestStepSchema,
    returns: ideTestAnswerSchema
  }
} as const satisfies Record<keyof TestingProtocolMap, MessageSchemas>;
