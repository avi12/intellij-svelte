import type { z } from "zod";

/**
 * A type guard from a schema, for a value that is used as it is rather than as a parsed copy: an error keeps its
 * class and its stack, an object its identity.
 *
 * @param schema - What the value must look like.
 * @returns Whether a value matches, narrowing it to the schema's type.
 * @example
 *   const isNamed = createGuard(z.looseObject({ name: z.string() }));
 *   if (isNamed(value)) console.log(value.name);
 */
export function createGuard<Schema extends z.ZodType>(schema: Schema) {
  return (value: unknown): value is z.infer<Schema> => schema.safeParse(value).success;
}
