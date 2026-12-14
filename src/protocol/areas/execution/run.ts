import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Run configurations: the host asks the app what to execute (`runCommand`) and what a file offers
 * (`produceRunConfiguration`), and the settings editor of a configuration is a surface whose options the app reads
 * (`readRunEditor`), changes (`changeRunEditor`) and hears reset (`resetRunEditor`). A coverage run's LCOV report is
 * read by the app (`readCoverage`) for the IDE's Coverage tool window.
 */
export const RunMessageType = {
  RUN_COMMAND: "runCommand",
  PRODUCE_RUN_CONFIGURATION: "produceRunConfiguration",
  READ_RUN_EDITOR: "readRunEditor",
  RESET_RUN_EDITOR: "resetRunEditor",
  CHANGE_RUN_EDITOR: "changeRunEditor",
  RUN_GUTTER: "runGutter",
  READ_COVERAGE: "readCoverage"
} as const;

/** What the surface of a run configuration's editor is named with, before its run type and number. */
export const RUN_EDITOR_SURFACE_PREFIX = "run:";

/** The options of one run configuration as the wire carries them; each type's own schema checks them. */
const runOptionsSchema = z.record(z.string(), z.json());

/** What the host starts for a configuration. */
export const runCommandSchema = z.object({
  command: z.string().min(1, "command names the program to start, like node or npm"),
  args: z.array(z.string()).optional(),
  cwd: z.string().min(1).optional(),
  env: z.record(z.string(), z.string()).optional()
});

const runRequestSchema = z.object({
  type: z.string().min(1),
  options: runOptionsSchema,
  projectPath: z.string().nullable(),
  /** The suites and name of each test to run again; left out for a plain run. */
  failed: z.array(z.array(z.string())).optional(),
  /** A run of "Run with Coverage": the answer names the LCOV report the run writes. */
  isCoverage: z.boolean().optional()
});

/** An LCOV report to read for the IDE's Coverage tool window; a relative file in it is the project folder's. */
const readCoverageSchema = z.object({
  path: z.string().min(1),
  projectPath: z.string().nullable()
});

/** The measured files of a report: absolute paths, lines counted from zero. */
const coverageSchema = z.object({
  files: z.array(
    z.object({
      path: z.string().min(1),
      lines: z.array(
        z.object({
          line: z.int().nonnegative(),
          hits: z.int().nonnegative(),
          isPartial: z.boolean().optional()
        })
      )
    })
  )
});

/** What the host starts, and for a coverage run the absolute path of the LCOV report it reads once the run ends. */
const runAnswerSchema = runCommandSchema.extend({
  coverageReport: z.string().min(1).optional()
});

const produceRequestSchema = z.object({
  type: z.string().min(1),
  path: z.string().min(1),
  projectPath: z.string().nullable()
});

const producedSchema = z.object({
  produced: z
    .object({
      name: z.string().min(1),
      options: runOptionsSchema
    })
    .nullable()
});

const gutterRequestSchema = z.object({
  type: z.string().min(1),
  path: z.string().min(1),
  text: z.string(),
  projectPath: z.string().nullable()
});

const gutterSchema = z.object({
  items: z.array(
    z.object({
      offset: z.number().int().nonnegative(),
      name: z.string().min(1),
      options: runOptionsSchema,
      /** The address of the test on the line, whose last result the icon shows. */
      testUrl: z.string().optional()
    })
  )
});

const runEditorSchema = z.object({
  type: z.string().min(1),
  options: runOptionsSchema
});

const runEditorResetSchema = z.object({
  surface: z.string().min(1),
  options: runOptionsSchema
});

const runEditorChangeSchema = z.object({
  surface: z.string().min(1),
  options: runOptionsSchema,
  /** Why the configuration cannot run, shown in the dialog; null when it can. */
  problem: z.string().nullable(),
  /** False for what the editor says as it opens, which is not an edit of the user's. */
  isEdit: z.boolean()
});

type RunRequest = z.infer<typeof runRequestSchema>;
type WireRunCommand = z.infer<typeof runAnswerSchema>;
type ProduceRequest = z.infer<typeof produceRequestSchema>;
type Produced = z.infer<typeof producedSchema>;
type GutterRequest = z.infer<typeof gutterRequestSchema>;
type Gutter = z.infer<typeof gutterSchema>;
type RunEditorState = z.infer<typeof runEditorSchema>;
type RunEditorReset = z.infer<typeof runEditorResetSchema>;
type RunEditorChange = z.infer<typeof runEditorChangeSchema>;

/** What each message of this area carries and what answering it returns. */
export interface RunProtocolMap {
  [RunMessageType.RUN_COMMAND]: ProtocolWithReturn<RunRequest, WireRunCommand>;
  [RunMessageType.PRODUCE_RUN_CONFIGURATION]: ProtocolWithReturn<ProduceRequest, Produced>;
  [RunMessageType.READ_RUN_EDITOR]: ProtocolWithReturn<{ surface: string }, RunEditorState>;
  [RunMessageType.RESET_RUN_EDITOR]: ProtocolWithReturn<RunEditorReset, void>;
  [RunMessageType.CHANGE_RUN_EDITOR]: ProtocolWithReturn<RunEditorChange, void>;
  [RunMessageType.RUN_GUTTER]: ProtocolWithReturn<GutterRequest, Gutter>;
  [RunMessageType.READ_COVERAGE]: ProtocolWithReturn<
    z.infer<typeof readCoverageSchema>,
    z.infer<typeof coverageSchema>
  >;
}

export const RUN_SCHEMAS = {
  [RunMessageType.RUN_COMMAND]: {
    data: runRequestSchema,
    returns: runAnswerSchema
  },
  [RunMessageType.PRODUCE_RUN_CONFIGURATION]: {
    data: produceRequestSchema,
    returns: producedSchema
  },
  [RunMessageType.READ_RUN_EDITOR]: {
    data: z.object({ surface: z.string().min(1) }),
    returns: runEditorSchema
  },
  [RunMessageType.RESET_RUN_EDITOR]: {
    data: runEditorResetSchema,
    returns: nothingSchema
  },
  [RunMessageType.CHANGE_RUN_EDITOR]: {
    data: runEditorChangeSchema,
    returns: nothingSchema
  },
  [RunMessageType.RUN_GUTTER]: {
    data: gutterRequestSchema,
    returns: gutterSchema
  },
  [RunMessageType.READ_COVERAGE]: {
    data: readCoverageSchema,
    returns: coverageSchema
  }
} as const satisfies Record<keyof RunProtocolMap, MessageSchemas>;
