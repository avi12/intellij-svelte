import { z } from "zod";

// What Kotlin declares and the JVM signatures leave out: part of model.json, which model.ts types.

/** Which declaration a JVM method is. */
const KotlinMemberKind = {
  FUNCTION: "function",
  GETTER: "getter",
  SETTER: "setter"
} as const;

/** How a type argument varies; none is invariant. */
const Variance = {
  IN: "in",
  OUT: "out"
} as const;

/** A type as Kotlin writes it: a class by its binary name, or a type variable. */
export interface KotlinType {
  class?: string | undefined;
  variable?: string | undefined;
  /** An argument without a type is `*`. */
  arguments?:
    | {
        variance?: (typeof Variance)[keyof typeof Variance] | undefined;
        type?: KotlinType | undefined;
      }[]
    | undefined;
  isNullable?: boolean | undefined;
  isSuspend?: boolean | undefined;
  isDefinitelyNonNull?: boolean | undefined;
}

const kotlinTypeSchema: z.ZodType<KotlinType> = z.lazy(() =>
  z.object({
    class: z.string().optional(),
    variable: z.string().optional(),
    arguments: z
      .array(
        z.object({
          variance: z.enum(Variance).optional(),
          type: kotlinTypeSchema.optional()
        })
      )
      .optional(),
    isNullable: z.boolean().optional(),
    isSuspend: z.boolean().optional(),
    isDefinitelyNonNull: z.boolean().optional()
  })
);

/** A member of a Kotlin type as Kotlin declares it. */
export const kotlinMemberSchema = z.object({
  kind: z.enum(KotlinMemberKind),
  name: z.string(),
  /** A `var`, seen from its getter. */
  isMutable: z.boolean().optional(),
  typeParameters: z.array(
    z.object({
      name: z.string(),
      bounds: z.array(kotlinTypeSchema)
    })
  ),
  receiver: kotlinTypeSchema.optional(),
  parameters: z.array(kotlinTypeSchema),
  result: kotlinTypeSchema
});

/** What a generated class must know about a class its signatures name. */
export const classFactsSchema = z.object({
  arity: z.number(),
  isInternal: z.boolean().optional(),
  isFinal: z.boolean().optional(),
  /** The only classes that may extend a sealed one. */
  permitted: z.array(z.string()).optional(),
  /** A value class: its wrapped property when public, and whether a plugin may construct it. */
  value: z
    .object({
      property: z.string().optional(),
      isConstructible: z.boolean()
    })
    .optional()
});
