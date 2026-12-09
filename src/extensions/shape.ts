import { z } from "zod";

// What can cross between a JVM method and Node by value: the "shape" of an
// answer. The build derives it from the method's JVM result once; it types the
// TypeScript side, checks what Node answers, and picks the Kotlin reader, so
// the three cannot drift.

/** The closed set of answers that cross by value. */
export const ShapeKind = {
  VOID: "void",
  BOOLEAN: "boolean",
  BYTE: "byte",
  SHORT: "short",
  INT: "int",
  LONG: "long",
  FLOAT: "float",
  DOUBLE: "double",
  STRING: "string",
  ENUM: "enum",
  LIST: "list",
  STRING_ARRAY: "stringArray",
  /** Anything the bridge encodes: an object of the IDE by handle, an array, a set or a map of them. */
  OBJECT: "object"
} as const;

/** One of `ShapeKind`'s values. */
type ShapeKind = (typeof ShapeKind)[keyof typeof ShapeKind];

/** The shape of one answer; `item` is the element of a list, `enumType` the enum's class. */
export interface Shape {
  readonly kind: ShapeKind;
  readonly isNullable: boolean;
  readonly item?: Shape | undefined;
  readonly enumType?: string | undefined;
}

/** Checks a shape the build writes; annotated, as a type that holds itself cannot be inferred into a declaration. */
export const shapeDescriptionSchema: z.ZodType<Shape> = z.strictObject({
  kind: z.enum(ShapeKind),
  isNullable: z.boolean(),
  get item() {
    return shapeDescriptionSchema.optional();
  },
  enumType: z.string().optional()
});

const WHOLE_NUMBERS: readonly ShapeKind[] = [ShapeKind.BYTE, ShapeKind.SHORT, ShapeKind.INT, ShapeKind.LONG];

/**
 * The zod schema Node's answer is checked with.
 *
 * @param shape - What the method answers.
 * @returns The schema; a nullable shape also accepts `undefined`, which Node's `undefined` means.
 */
export function shapeSchema(shape: Shape): z.ZodType {
  const base = baseSchema(shape);
  return shape.isNullable ? base.nullish() : base;
}

function baseSchema({ kind, item, enumType }: Shape): z.ZodType {
  if (kind === ShapeKind.VOID) {
    return z.unknown();
  }

  if (kind === ShapeKind.BOOLEAN) {
    return z.boolean();
  }

  if (kind === ShapeKind.STRING) {
    return z.string();
  }

  if (kind === ShapeKind.ENUM) {
    return z.union([z.string(), z.object({ $enum: z.string() })]).describe(enumType ?? "enum");
  }

  if (kind === ShapeKind.OBJECT) {
    return z.custom(value => value !== null && value !== undefined);
  }

  if (kind === ShapeKind.STRING_ARRAY) {
    return z.array(z.string());
  }

  if (kind === ShapeKind.LIST) {
    return z.array(item === undefined ? z.unknown() : shapeSchema(item));
  }

  return WHOLE_NUMBERS.includes(kind) ? z.number().int() : z.number();
}
