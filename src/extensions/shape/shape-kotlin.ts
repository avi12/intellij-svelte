import { kotlinString } from "#src/shims/kotlin.js";

import { ShapeKind } from "./shape.ts";
import type { Shape } from "./shape.ts";

// A shape as Kotlin source: the reader of the host's `ValueKind`, the answer a
// call gives when Node does not, and a value written into the class itself.

const READERS: Readonly<Partial<Record<ShapeKind, string>>> = {
  [ShapeKind.VOID]: "ValueKind.UNIT",
  [ShapeKind.BOOLEAN]: "ValueKind.BOOLEAN",
  [ShapeKind.BYTE]: "ValueKind.BYTE",
  [ShapeKind.SHORT]: "ValueKind.SHORT",
  [ShapeKind.INT]: "ValueKind.INT",
  [ShapeKind.LONG]: "ValueKind.LONG",
  [ShapeKind.FLOAT]: "ValueKind.FLOAT",
  [ShapeKind.DOUBLE]: "ValueKind.DOUBLE",
  [ShapeKind.STRING]: "ValueKind.TEXT",
  [ShapeKind.STRING_ARRAY]: "ValueKind.TEXT_ARRAY"
};
const ZEROS: Readonly<Partial<Record<ShapeKind, string>>> = {
  [ShapeKind.VOID]: "Unit",
  [ShapeKind.BOOLEAN]: "false",
  [ShapeKind.BYTE]: "0.toByte()",
  [ShapeKind.SHORT]: "0.toShort()",
  [ShapeKind.INT]: "0",
  [ShapeKind.LONG]: "0L",
  [ShapeKind.FLOAT]: "0f",
  [ShapeKind.DOUBLE]: "0.0",
  [ShapeKind.STRING]: '""',
  [ShapeKind.STRING_ARRAY]: "emptyArray()",
  [ShapeKind.LIST]: "emptyList()"
};

/** The Kotlin name of an enum class from its binary name. */
function enumClass(binaryName: string) {
  return binaryName.replaceAll("$", ".");
}

/**
 * The `ValueKind` that turns Node's answer into the method's result.
 *
 * @param shape - The shape of the answer.
 * @returns A Kotlin expression.
 */
export function kotlinReader(shape: Shape): string {
  if (shape.kind === ShapeKind.LIST) {
    return `ValueKind.listOf(${kotlinReader(
      shape.item ?? {
        kind: ShapeKind.STRING,
        isNullable: false
      }
    )})`;
  }

  if (shape.kind === ShapeKind.ENUM) {
    return `ValueKind.enumOf(${enumClass(shape.enumType ?? "")}::valueOf)`;
  }

  return READERS[shape.kind] ?? "ValueKind.UNIT";
}

/**
 * What a call answers when Node cannot: nothing for a nullable result, else the zero of its kind.
 *
 * @param shape - The shape of the answer.
 * @returns A Kotlin expression, or nothing when no zero exists (an enum that is not nullable).
 */
export function kotlinZero(shape: Shape) {
  return shape.isNullable ? "null" : ZEROS[shape.kind];
}

/**
 * A value of the given shape written as Kotlin source, for an answer fixed at build time.
 *
 * @param options - The value, as the extension file gives it, and its shape.
 * @returns The literal; throws when the value is not of the shape.
 */
export function kotlinLiteral({ value, shape }: { value: unknown; shape: Shape }): string {
  if (value === null || value === undefined) {
    if (!shape.isNullable) {
      throw new Error(`a ${shape.kind} answer cannot be null`);
    }

    return "null";
  }

  if (shape.kind === ShapeKind.LIST && Array.isArray(value)) {
    return `listOf(${value
      .map(item =>
        kotlinLiteral({
          value: item,
          shape: shape.item ?? shape
        })
      )
      .join(", ")})`;
  }

  if (shape.kind === ShapeKind.STRING_ARRAY && Array.isArray(value)) {
    return `arrayOf(${value.map(item => kotlinString(String(item))).join(", ")})`;
  }

  if (shape.kind === ShapeKind.ENUM && typeof value === "string") {
    return `${enumClass(shape.enumType ?? "")}.${value}`;
  }

  if (shape.kind === ShapeKind.STRING && typeof value === "string") {
    return kotlinString(value);
  }

  if (shape.kind === ShapeKind.BOOLEAN && typeof value === "boolean") {
    return String(value);
  }

  if (typeof value === "number") {
    return numberLiteral({
      value,
      kind: shape.kind
    });
  }

  throw new Error(`${JSON.stringify(value)} is not a ${shape.kind}`);
}

function numberLiteral({ value, kind }: { value: number; kind: ShapeKind }) {
  const literals: Readonly<Partial<Record<ShapeKind, string>>> = {
    [ShapeKind.BYTE]: `${value}.toByte()`,
    [ShapeKind.SHORT]: `${value}.toShort()`,
    [ShapeKind.INT]: String(value),
    [ShapeKind.LONG]: `${value}L`,
    [ShapeKind.FLOAT]: `${value}f`,
    [ShapeKind.DOUBLE]: Number.isInteger(value) ? `${value}.0` : String(value)
  };
  const literal = literals[kind];
  if (literal === undefined) {
    throw new Error(`${value} is not a ${kind}`);
  }

  return literal;
}
