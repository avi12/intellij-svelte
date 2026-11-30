import { z } from "zod";

import type { JvmType } from "#src/extensions/jvm/jvm-signature.js";
import type { Model } from "#src/metadata/model.js";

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
  STRING_ARRAY: "stringArray"
} as const;

/** One of `ShapeKind`'s values. */
export type ShapeKind = (typeof ShapeKind)[keyof typeof ShapeKind];

/** The shape of one answer; `item` is the element of a list, `enumType` the enum's class. */
export interface Shape {
  readonly kind: ShapeKind;
  readonly isNullable: boolean;
  readonly item?: Shape;
  readonly enumType?: string;
}

const SCALARS: ReadonlyMap<string, ShapeKind> = new Map([
  ["Z", ShapeKind.BOOLEAN],
  ["B", ShapeKind.BYTE],
  ["S", ShapeKind.SHORT],
  ["I", ShapeKind.INT],
  ["J", ShapeKind.LONG],
  ["F", ShapeKind.FLOAT],
  ["D", ShapeKind.DOUBLE],
  ["V", ShapeKind.VOID],
  ["kotlin.Unit", ShapeKind.VOID],
  ["java.lang.Boolean", ShapeKind.BOOLEAN],
  ["java.lang.Byte", ShapeKind.BYTE],
  ["java.lang.Short", ShapeKind.SHORT],
  ["java.lang.Integer", ShapeKind.INT],
  ["java.lang.Long", ShapeKind.LONG],
  ["java.lang.Float", ShapeKind.FLOAT],
  ["java.lang.Double", ShapeKind.DOUBLE],
  ["java.lang.String", ShapeKind.STRING],
  ["java.lang.CharSequence", ShapeKind.STRING]
]);
const LISTS = new Set(["java.util.List", "java.util.Collection", "java.lang.Iterable"]);
const WHOLE_NUMBERS: readonly ShapeKind[] = [ShapeKind.BYTE, ShapeKind.SHORT, ShapeKind.INT, ShapeKind.LONG];

/**
 * The shape of a JVM result.
 *
 * @param options - The type, whether the model says it may be null, and the model (which tells enums apart).
 * @returns The shape, or why the result cannot cross by value (the build error's reason).
 */
export function shapeOf({
  type,
  isNullable,
  model
}: {
  type: JvmType;
  isNullable: boolean;
  model: Model;
}): { shape: Shape } | { reason: string } {
  if (type.kind === "primitive") {
    return resolved({
      kind: SCALARS.get(type.code),
      isNullable: false
    });
  }

  if (type.kind === "array") {
    const isStrings = type.element.kind === "class" && type.element.name === "java.lang.String";
    return isStrings
      ? resolved({
          kind: ShapeKind.STRING_ARRAY,
          isNullable
        })
      : { reason: "an array of anything but strings cannot cross by value" };
  }

  if (type.kind === "variable") {
    return { reason: `the type variable ${type.name} stands for a type the generated class does not know` };
  }

  const scalar = SCALARS.get(type.name);
  if (scalar !== undefined) {
    return resolved({
      kind: scalar,
      isNullable: isNullable && scalar !== ShapeKind.VOID
    });
  }

  if (LISTS.has(type.name)) {
    return listShape({
      type,
      isNullable,
      model
    });
  }

  const modelType = model.types.find(candidate => candidate.name === type.name);
  if (modelType?.kind === "enum") {
    return {
      shape: {
        kind: ShapeKind.ENUM,
        isNullable,
        enumType: type.name
      }
    };
  }

  return { reason: `${type.name} is an object of the IDE, which cannot be answered from TypeScript by value` };
}

function resolved({ kind, isNullable }: { kind: ShapeKind | undefined; isNullable: boolean }) {
  return kind === undefined
    ? { reason: "an unknown primitive" }
    : {
        shape: {
          kind,
          isNullable
        }
      };
}

function listShape({ type, isNullable, model }: { type: JvmType; isNullable: boolean; model: Model }) {
  const argument = type.kind === "class" ? type.args[0] : undefined;
  if (argument?.type === undefined) {
    return { reason: "a list whose element type is not known cannot cross by value" };
  }

  const item = shapeOf({
    type: argument.type,
    isNullable: false,
    model
  });
  if ("reason" in item || item.shape.kind === ShapeKind.VOID) {
    return "reason" in item ? item : { reason: "a list of nothing cannot cross by value" };
  }

  return {
    shape: {
      kind: ShapeKind.LIST,
      isNullable,
      item: item.shape
    }
  };
}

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

  if (kind === ShapeKind.STRING_ARRAY) {
    return z.array(z.string());
  }

  if (kind === ShapeKind.LIST) {
    return z.array(item === undefined ? z.unknown() : shapeSchema(item));
  }

  return WHOLE_NUMBERS.includes(kind) ? z.number().int() : z.number();
}
