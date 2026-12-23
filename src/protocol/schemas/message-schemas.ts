import { z } from "zod";

/** What one message carries and answers with, as schemas; every area's record maps its messages to these. */
export interface MessageSchemas {
  data: z.ZodType;
  returns: z.ZodType;
}

/** The data of a message that carries nothing, and the answer of one that returns nothing. */
export const nothingSchema = z.null();

/** An answer that is text, or null when there is none. */
export const optionalTextSchema = z.string().nullable();

/** A count, an index or an offset. */
export const nonNegativeSchema = z.int().nonnegative();

/**
 * What every request carries that may wait for a capability: how long the host may wait for it, in milliseconds. 0
 * takes what there is now, null waits with no limit.
 */
export const capabilityWaitSchema = z.object({ timeoutMs: nonNegativeSchema.nullable() });
