import type { z } from "zod";

/**
 * Wraps a handler so that what the host sent is checked before the component
 * or the app sees it: a payload of another shape throws here, naming what was
 * wrong, instead of reaching typed code as something it is not.
 *
 * @param options - The wrapping.
 * @param options.schema - The shape of the payload of the event.
 * @param options.handler - What runs with the parsed payload.
 * @returns The handler the element listens with.
 */
export function parsedHandler<Schema extends z.ZodType>({
  schema,
  handler
}: {
  schema: Schema;
  handler: (event: z.infer<Schema>) => void;
}) {
  return (payload: unknown) => handler(schema.parse(payload));
}
