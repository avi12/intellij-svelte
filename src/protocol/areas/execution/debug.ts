import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Debugging: the host drives a session (`startDebugSession`, breakpoints, stepping) and reads and changes its frames
 * and values; the app, which speaks the Debug Adapter Protocol to the plugin's adapter, tells what the program does
 * (`debugOutput`, `debugStopped`, `debugContinued`, `debugEnded`) and asks for the child session an adapter's
 * `startDebugging` wants (`startChildDebugSession`). Lines and columns count from zero.
 */
export const DebugMessageType = {
  START_DEBUG_SESSION: "startDebugSession",
  SET_DEBUG_BREAKPOINTS: "setDebugBreakpoints",
  CONTROL_DEBUG_SESSION: "controlDebugSession",
  READ_DEBUG_FRAMES: "readDebugFrames",
  READ_DEBUG_SCOPES: "readDebugScopes",
  READ_DEBUG_VARIABLES: "readDebugVariables",
  EVALUATE_IN_DEBUG_SESSION: "evaluateInDebugSession",
  SET_DEBUG_VARIABLE: "setDebugVariable",
  START_CHILD_DEBUG_SESSION: "startChildDebugSession",
  DEBUG_OUTPUT: "debugOutput",
  DEBUG_STOPPED: "debugStopped",
  DEBUG_CONTINUED: "debugContinued",
  DEBUG_ENDED: "debugEnded"
} as const;

/** What the user may tell a running session to do. */
export const DebugCommand = {
  RESUME: "resume",
  PAUSE: "pause",
  STEP_OVER: "stepOver",
  STEP_INTO: "stepInto",
  STEP_OUT: "stepOut",
  RUN_TO_LINE: "runToLine",
  STOP: "stop"
} as const;

/** One of `DebugCommand`'s values. */
export type DebugCommand = (typeof DebugCommand)[keyof typeof DebugCommand];

/** Where a debuggee's text goes in the console. */
export const DebugOutputCategory = {
  STDOUT: "stdout",
  STDERR: "stderr",
  /** The debugger's own notes. */
  CONSOLE: "console"
} as const;

/** One of `DebugOutputCategory`'s values. */
export type DebugOutputCategory = (typeof DebugOutputCategory)[keyof typeof DebugOutputCategory];

const sessionSchema = z.object({ sessionId: z.string().min(1) });
const idSchema = z.int();

const breakpointSchema = z.object({
  line: nonNegativeSchema,
  /** Stop only when this expression is true. */
  condition: z.string().optional(),
  /** Write this instead of stopping; `{expression}` is replaced by its value. */
  logMessage: z.string().optional()
});

const verifiedSchema = z.object({
  line: nonNegativeSchema,
  isVerified: z.boolean(),
  message: z.string().optional()
});

const fileBreakpointsSchema = z.object({
  path: z.string().min(1),
  breakpoints: z.array(breakpointSchema)
});

const frameSchema = z.object({
  id: idSchema,
  name: z.string(),
  path: z.string().nullable(),
  line: nonNegativeSchema,
  column: nonNegativeSchema
});

const variableSchema = z.object({
  name: z.string(),
  value: z.string(),
  type: z.string().nullable(),
  /** What `readDebugVariables` is asked with for the value's parts; 0 when it has none. */
  reference: nonNegativeSchema
});

const startSchema = sessionSchema.extend({
  type: z.string().min(1),
  options: z.record(z.string(), z.json()),
  projectPath: z.string().nullable(),
  breakpoints: z.array(fileBreakpointsSchema),
  /** The child session the app asked for with `startChildDebugSession`, which this session is. */
  childToken: z.string().min(1).optional()
});

const startedSchema = z.object({
  files: z.array(
    z.object({
      path: z.string().min(1),
      breakpoints: z.array(verifiedSchema)
    })
  ),
  /** The adapter gives a variable a new value (`setDebugVariable`). */
  canSetVariables: z.boolean()
});

/** A new value for a variable of a container, written as the adapter's language reads it. */
const setVariableSchema = sessionSchema.extend({
  /** The container's `reference`: a scope's, or a variable's with parts. */
  reference: nonNegativeSchema,
  name: z.string(),
  value: z.string()
});

/** A session an adapter's `startDebugging` asks for, shown under the parent's run configuration. */
const startChildSchema = z.object({
  parentSessionId: z.string().min(1),
  /** The tab's name. */
  name: z.string().min(1),
  /** What the host passes back in the child's `startDebugSession`, so the app knows which child it is. */
  childToken: z.string().min(1)
});

const controlSchema = sessionSchema.extend({
  command: z.enum(DebugCommand),
  threadId: idSchema.nullable(),
  /** The line `runToLine` runs to. */
  path: z.string().optional(),
  line: nonNegativeSchema.optional()
});

const stoppedSchema = sessionSchema.extend({
  reason: z.string(),
  threadId: idSchema,
  threads: z.array(
    z.object({
      id: idSchema,
      name: z.string()
    })
  ),
  /** The stack of the thread that stopped, the innermost first. */
  frames: z.array(frameSchema)
});

const outputSchema = sessionSchema.extend({
  category: z.enum(DebugOutputCategory),
  text: z.string()
});

type SessionRequest = z.infer<typeof sessionSchema>;
type StartRequest = z.infer<typeof startSchema>;
type Started = z.infer<typeof startedSchema>;
/** One breakpoint of a file, as the IDE has it. */
export type SourceBreakpoint = z.infer<typeof breakpointSchema>;
/** Whether the debugger could set a breakpoint where it was asked to. */
export type VerifiedBreakpoint = z.infer<typeof verifiedSchema>;
/** One frame of a thread's stack. */
export type DebugFrame = z.infer<typeof frameSchema>;
/** A name and value in a scope, an object or an evaluation. */
export type DebugVariable = z.infer<typeof variableSchema>;
/** Where the program stopped. */
export type DebugStop = Omit<z.infer<typeof stoppedSchema>, "sessionId">;
type SetBreakpoints = SessionRequest & z.infer<typeof fileBreakpointsSchema>;
type Control = z.infer<typeof controlSchema>;
type Output = z.infer<typeof outputSchema>;
type Stopped = z.infer<typeof stoppedSchema>;

/** What each message of this area carries and what answering it returns. */
export interface DebugProtocolMap {
  [DebugMessageType.START_DEBUG_SESSION]: ProtocolWithReturn<StartRequest, Started>;
  [DebugMessageType.SET_DEBUG_BREAKPOINTS]: ProtocolWithReturn<SetBreakpoints, { breakpoints: VerifiedBreakpoint[] }>;
  [DebugMessageType.CONTROL_DEBUG_SESSION]: ProtocolWithReturn<Control, void>;
  [DebugMessageType.READ_DEBUG_FRAMES]: ProtocolWithReturn<
    SessionRequest & { threadId: number },
    { frames: DebugFrame[] }
  >;
  [DebugMessageType.READ_DEBUG_SCOPES]: ProtocolWithReturn<
    SessionRequest & { frameId: number },
    {
      scopes: {
        name: string;
        reference: number;
      }[];
    }
  >;
  [DebugMessageType.READ_DEBUG_VARIABLES]: ProtocolWithReturn<
    SessionRequest & { reference: number },
    { variables: DebugVariable[] }
  >;
  [DebugMessageType.EVALUATE_IN_DEBUG_SESSION]: ProtocolWithReturn<
    SessionRequest & {
      frameId: number | null;
      expression: string;
    },
    DebugVariable
  >;
  [DebugMessageType.SET_DEBUG_VARIABLE]: ProtocolWithReturn<z.infer<typeof setVariableSchema>, DebugVariable>;
  [DebugMessageType.START_CHILD_DEBUG_SESSION]: ProtocolWithReturn<z.infer<typeof startChildSchema>, void>;
  [DebugMessageType.DEBUG_OUTPUT]: ProtocolWithReturn<Output, void>;
  [DebugMessageType.DEBUG_STOPPED]: ProtocolWithReturn<Stopped, void>;
  [DebugMessageType.DEBUG_CONTINUED]: ProtocolWithReturn<SessionRequest, void>;
  [DebugMessageType.DEBUG_ENDED]: ProtocolWithReturn<SessionRequest & { exitCode: number }, void>;
}

export const DEBUG_SCHEMAS = {
  [DebugMessageType.START_DEBUG_SESSION]: {
    data: startSchema,
    returns: startedSchema
  },
  [DebugMessageType.SET_DEBUG_BREAKPOINTS]: {
    data: fileBreakpointsSchema.extend(sessionSchema.shape),
    returns: z.object({ breakpoints: z.array(verifiedSchema) })
  },
  [DebugMessageType.CONTROL_DEBUG_SESSION]: {
    data: controlSchema,
    returns: nothingSchema
  },
  [DebugMessageType.READ_DEBUG_FRAMES]: {
    data: sessionSchema.extend({ threadId: idSchema }),
    returns: z.object({ frames: z.array(frameSchema) })
  },
  [DebugMessageType.READ_DEBUG_SCOPES]: {
    data: sessionSchema.extend({ frameId: idSchema }),
    returns: z.object({
      scopes: z.array(
        z.object({
          name: z.string(),
          reference: nonNegativeSchema
        })
      )
    })
  },
  [DebugMessageType.READ_DEBUG_VARIABLES]: {
    data: sessionSchema.extend({ reference: nonNegativeSchema }),
    returns: z.object({ variables: z.array(variableSchema) })
  },
  [DebugMessageType.EVALUATE_IN_DEBUG_SESSION]: {
    data: sessionSchema.extend({
      frameId: idSchema.nullable(),
      expression: z.string()
    }),
    returns: variableSchema
  },
  [DebugMessageType.SET_DEBUG_VARIABLE]: {
    data: setVariableSchema,
    returns: variableSchema
  },
  [DebugMessageType.START_CHILD_DEBUG_SESSION]: {
    data: startChildSchema,
    returns: nothingSchema
  },
  [DebugMessageType.DEBUG_OUTPUT]: {
    data: outputSchema,
    returns: nothingSchema
  },
  [DebugMessageType.DEBUG_STOPPED]: {
    data: stoppedSchema,
    returns: nothingSchema
  },
  [DebugMessageType.DEBUG_CONTINUED]: {
    data: sessionSchema,
    returns: nothingSchema
  },
  [DebugMessageType.DEBUG_ENDED]: {
    data: sessionSchema.extend({ exitCode: z.int() }),
    returns: nothingSchema
  }
} as const satisfies Record<keyof DebugProtocolMap, MessageSchemas>;
