import type { JvmType } from "#src/extensions/jvm/jvm-signature.js";
import type { Model } from "#src/metadata/model.js";

import { ShapeKind } from "./shape.ts";
import type { Shape } from "./shape.ts";

// The TypeScript spelling of what crosses: parameters by their JVM type, and
// answers by their shape.

const NUMBERS = new Set(["B", "S", "I", "J", "F", "D"]);
const BOXED_NUMBERS = new Set([
  "java.lang.Byte",
  "java.lang.Short",
  "java.lang.Integer",
  "java.lang.Long",
  "java.lang.Float",
  "java.lang.Double",
  "java.lang.Number"
]);
const TEXTS = new Set(["java.lang.String", "java.lang.CharSequence", "java.lang.Character"]);
const BOOLEANS = new Set(["java.lang.Boolean"]);
const LISTS = new Set(["java.util.List", "java.util.Collection", "java.lang.Iterable", "java.util.Set"]);

function handle(name: string) {
  return `Handle<${JSON.stringify(name)}>`;
}

function primitiveType(code: string) {
  if (code === "Z") {
    return "boolean";
  }

  if (code === "C") {
    return "string";
  }

  return code === "V" ? "void" : "number";
}

function classType({
  name,
  args,
  model
}: {
  name: string;
  args: readonly (JvmType | undefined)[];
  model: Model;
}): string {
  if (TEXTS.has(name)) {
    return "string";
  }

  if (BOOLEANS.has(name)) {
    return "boolean";
  }

  if (BOXED_NUMBERS.has(name)) {
    return "number";
  }

  if (name === "java.lang.Object") {
    return "unknown";
  }

  if (name === "kotlin.Unit") {
    return "void";
  }

  if (LISTS.has(name)) {
    return `readonly ${wrapped(
      tsType({
        type: args[0],
        model
      })
    )}[]`;
  }

  if (name === "java.util.Map") {
    return `TaggedMap<${tsType({
      type: args[0],
      model
    })}, ${tsType({
      type: args[1],
      model
    })}>`;
  }

  return model.types.find(candidate => candidate.name === name)?.kind === "enum"
    ? `EnumValue<${JSON.stringify(name)}>`
    : handle(name);
}

function wrapped(text: string) {
  return /[|&]/u.test(text) ? `(${text})` : text;
}

/**
 * A JVM type as a parameter's TypeScript type.
 *
 * @param options - The type (absent for an unbound argument, which is unknown) and the model, which tells enums apart.
 * @returns TypeScript source: values by value, every other object of the IDE a `Handle`.
 */
export function tsType({ type, model }: { type: JvmType | undefined; model: Model }): string {
  if (type === undefined || type.kind === "variable") {
    return "unknown";
  }

  if (type.kind === "primitive") {
    return NUMBERS.has(type.code) || type.code === "Z" || type.code === "C" || type.code === "V"
      ? primitiveType(type.code)
      : "unknown";
  }

  if (type.kind === "array") {
    return `readonly ${wrapped(
      tsType({
        type: type.element,
        model
      })
    )}[]`;
  }

  return classType({
    name: type.name,
    args: type.args.map(argument => argument.type),
    model
  });
}

/**
 * A shape as the TypeScript type of what an extension answers.
 *
 * @param shape - The shape of the answer.
 * @returns TypeScript source.
 */
export function shapeType(shape: Shape): string {
  const base = baseShapeType(shape);
  return shape.isNullable ? `${base} | null | undefined` : base;
}

function baseShapeType({ kind, item }: Shape): string {
  if (kind === ShapeKind.LIST) {
    return `readonly ${wrapped(item === undefined ? "unknown" : shapeType(item))}[]`;
  }

  const types: Readonly<Partial<Record<ShapeKind, string>>> = {
    [ShapeKind.VOID]: "void",
    [ShapeKind.BOOLEAN]: "boolean",
    [ShapeKind.STRING]: "string",
    [ShapeKind.ENUM]: "string",
    [ShapeKind.STRING_ARRAY]: "readonly string[]"
  };
  return types[kind] ?? "number";
}
