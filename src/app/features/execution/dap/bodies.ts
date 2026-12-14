// The parts of the Debug Adapter Protocol's bodies the plugin reads, and how they are read into the wire's shapes.
// The protocol counts lines and columns from one; the wire counts from zero.

import { z } from "zod";

import type { DebugFrame, DebugVariable, SourceBreakpoint } from "#src/protocol/areas/execution/debug.js";

export const capabilitiesSchema = z
  .object({
    supportsConfigurationDoneRequest: z.boolean().optional(),
    supportsSetVariable: z.boolean().optional(),
    exceptionBreakpointFilters: z
      .array(
        z.object({
          filter: z.string(),
          default: z.boolean().optional()
        })
      )
      .optional()
  })
  .prefault({});

export const breakpointsBodySchema = z.object({
  breakpoints: z.array(
    z.object({
      verified: z.boolean(),
      message: z.string().optional()
    })
  )
});

export const stoppedBodySchema = z.object({
  reason: z.string(),
  threadId: z.int().optional()
});

export const outputBodySchema = z.object({
  category: z.string().optional(),
  output: z.string()
});

export const exitedBodySchema = z.object({ exitCode: z.int() });

export const threadsBodySchema = z.object({
  threads: z.array(
    z.object({
      id: z.int(),
      name: z.string()
    })
  )
});

const stackBodySchema = z.object({
  stackFrames: z.array(
    z.object({
      id: z.int(),
      name: z.string(),
      line: z.int(),
      column: z.int(),
      source: z.object({ path: z.string().optional() }).optional()
    })
  )
});

export const scopesBodySchema = z.object({
  scopes: z.array(
    z.object({
      name: z.string(),
      variablesReference: z.int()
    })
  )
});

const variablesBodySchema = z.object({
  variables: z.array(
    z.object({
      name: z.string(),
      value: z.string(),
      type: z.string().optional(),
      variablesReference: z.int()
    })
  )
});

export const evaluateBodySchema = z.object({
  result: z.string(),
  type: z.string().optional(),
  variablesReference: z.int()
});

/** A `setVariable` response: the new value, and its parts' reference when the adapter tells it. */
export const setVariableBodySchema = z.object({
  value: z.string(),
  type: z.string().optional(),
  variablesReference: z.int().optional()
});

/**
 * The frames of a `stackTrace` response as the wire carries them.
 *
 * @example
 *   framesOf(await request({ command: "stackTrace" }));
 */
export function framesOf(body: unknown) {
  return stackBodySchema.parse(body).stackFrames.map<DebugFrame>(({ id, name, line, column, source }) => ({
    id,
    name,
    path: source?.path ?? null,
    line: Math.max(line - 1, 0),
    column: Math.max(column - 1, 0)
  }));
}

/**
 * The variables of a `variables` response as the wire carries them.
 *
 * @example
 *   variablesOf(await request({ command: "variables" }));
 */
export function variablesOf(body: unknown) {
  return variablesBodySchema.parse(body).variables.map<DebugVariable>(({ name, value, type, variablesReference }) => ({
    name,
    value,
    type: type ?? null,
    reference: variablesReference
  }));
}

/**
 * The breakpoints of a `setBreakpoints` request, counted from one.
 *
 * @example
 *   sourceBreakpointsOf([{ line: 0 }]);
 */
export function sourceBreakpointsOf(breakpoints: readonly SourceBreakpoint[]) {
  return breakpoints.map(({ line, condition, logMessage }) => ({
    line: line + 1,
    ...(condition !== undefined && {
      condition
    }),
    ...(logMessage !== undefined && {
      logMessage
    })
  }));
}
