import { z } from "zod";

// The wire contract of `tooling/PROTOCOL.md`: the one home of the message schemas between the server and its host,
// the runtime. The server's side is `tooling/crates/hot-core/src/protocol.rs`; both are tested against
// `tooling/crates/hot-core/tests/wire.json`.

/** The `type` of every message, in both directions. */
export const NativeMessageType = {
  COMPILE: "compile",
  COMPILED: "compiled",
  COMPILE_FAILED: "compileFailed",
  FAILED: "failed",
  FETCH: "fetch",
  MODULE: "module",
  START: "start",
  UPDATE: "update",
  RESTART: "restart",
  ACCEPTS: "accepts",
  INVALIDATE: "invalidate",
  BROKEN: "broken",
  APPLIED: "applied",
  SYNC: "sync",
  SYNCED: "synced",
  ADOPT: "adopt",
  CHANGED: "changed"
} as const;

const requestId = z.number().int();
const moduleId = z.string().min(1);

const boundarySchema = z.object({
  id: moduleId,
  acceptedBy: moduleId
});

/** A module sent along with the command that needs it. */
const pushedModuleSchema = z.object({
  id: moduleId,
  code: z.string()
});

/** A module the runtime holds, as it tells a server that takes it over. */
const adoptedModuleSchema = pushedModuleSchema.extend({
  isSelfAccepting: z.boolean(),
  acceptedDependencies: z.array(moduleId)
});

const compileRequestSchema = z.object({
  type: z.literal(NativeMessageType.COMPILE),
  requestId,
  id: moduleId,
  source: z.string()
});

/** What the server sends the runtime. */
export const serverMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(NativeMessageType.MODULE),
    requestId,
    id: moduleId,
    code: z.string()
  }),
  z.object({
    type: z.literal(NativeMessageType.FAILED),
    requestId,
    message: z.string()
  }),
  compileRequestSchema,
  z.object({
    type: z.literal(NativeMessageType.SYNCED),
    requestId
  }),
  z.object({
    type: z.literal(NativeMessageType.START),
    entry: moduleId
  }),
  z.object({
    type: z.literal(NativeMessageType.UPDATE),
    boundaries: z.array(boundarySchema),
    invalidated: z.array(moduleId),
    modules: z.array(pushedModuleSchema)
  }),
  z.object({
    type: z.literal(NativeMessageType.RESTART),
    invalidated: z.array(moduleId),
    modules: z.array(pushedModuleSchema)
  })
]);

/** What the runtime sends the server. */
export const runtimeMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(NativeMessageType.FETCH),
    requestId,
    id: moduleId
  }),
  z.object({
    type: z.literal(NativeMessageType.COMPILED),
    requestId,
    code: z.string(),
    inputs: z.array(moduleId).optional()
  }),
  z.object({
    type: z.literal(NativeMessageType.COMPILE_FAILED),
    requestId,
    message: z.string(),
    inputs: z.array(moduleId).optional()
  }),
  z.object({
    type: z.literal(NativeMessageType.ACCEPTS),
    id: moduleId,
    dependency: moduleId.optional()
  }),
  z.object({
    type: z.literal(NativeMessageType.INVALIDATE),
    id: moduleId
  }),
  z.object({
    type: z.literal(NativeMessageType.CHANGED),
    ids: z.array(moduleId)
  }),
  z.object({ type: z.literal(NativeMessageType.BROKEN) }),
  z.object({
    type: z.literal(NativeMessageType.ADOPT),
    modules: z.array(adoptedModuleSchema)
  }),
  z.object({
    type: z.literal(NativeMessageType.SYNC),
    requestId
  }),
  z.discriminatedUnion("isOk", [
    z.object({
      type: z.literal(NativeMessageType.APPLIED),
      isOk: z.literal(true)
    }),
    z.object({
      type: z.literal(NativeMessageType.APPLIED),
      isOk: z.literal(false),
      message: z.string()
    })
  ])
]);

/** A module to import again, and the module whose accept callbacks receive it. */
export type Boundary = z.infer<typeof boundarySchema>;
/** A module's id and code, sent ahead of its import. */
export type PushedModule = z.infer<typeof pushedModuleSchema>;
/** A request to compile one file. */
export type CompileRequest = z.infer<typeof compileRequestSchema>;
/** What the server tells the runtime. */
export type ServerMessage = z.infer<typeof serverMessageSchema>;
/** What the runtime tells the server. */
export type RuntimeMessage = z.infer<typeof runtimeMessageSchema>;
