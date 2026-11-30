import { z } from "zod";

/** What a UI operation does to the host's tree of native components. */
export const OpKind = {
  CREATE: "create",
  SET: "set",
  UNSET: "unset",
  CHILDREN: "children",
  LISTEN: "listen",
  UNLISTEN: "unlisten",
  DISPOSE: "dispose"
} as const;

const nodeIdSchema = z.int().nonnegative();
const nameSchema = z.string().min(1);

const createSchema = z.object({
  op: z.literal(OpKind.CREATE),
  id: nodeIdSchema,
  tag: nameSchema
});
const setSchema = z.object({
  op: z.literal(OpKind.SET),
  id: nodeIdSchema,
  name: nameSchema,
  value: z.json()
});
const unsetSchema = z.object({
  op: z.literal(OpKind.UNSET),
  id: nodeIdSchema,
  name: nameSchema
});
const childrenSchema = z.object({
  op: z.literal(OpKind.CHILDREN),
  id: nodeIdSchema,
  children: z.array(nodeIdSchema)
});
const listenSchema = z.object({
  op: z.literal(OpKind.LISTEN),
  id: nodeIdSchema,
  event: nameSchema
});
const unlistenSchema = z.object({
  op: z.literal(OpKind.UNLISTEN),
  id: nodeIdSchema,
  event: nameSchema
});
const disposeSchema = z.object({
  op: z.literal(OpKind.DISPOSE),
  id: nodeIdSchema
});

/** One change to the host's component tree; a commit carries a batch of them, applied in order on the UI thread. */
export const opSchema = z.discriminatedUnion("op", [
  createSchema,
  setSchema,
  unsetSchema,
  childrenSchema,
  listenSchema,
  unlistenSchema,
  disposeSchema
]);

/** The root id of a commit that empties its surface. */
export const NO_ROOT = -1;

/** One UI operation. */
export type Operation = z.infer<typeof opSchema>;

/** A batch of operations that become visible together, with the surface it fills when that changed. */
export const commitSchema = z.object({
  ops: z.array(opSchema),
  root: z
    .object({
      surface: nameSchema,
      id: z.int().min(NO_ROOT)
    })
    .optional()
});

/** A commit, as `commitSchema` parses it. */
export type Commit = z.infer<typeof commitSchema>;
