import type { SigType } from "#src/bridge/generate/signature.js";

const NUMBERS = new Set(["byte", "short", "int", "long", "float", "double"]);
const BOXED_NUMBERS = new Set([
  "java.lang.Byte",
  "java.lang.Short",
  "java.lang.Integer",
  "java.lang.Long",
  "java.lang.Float",
  "java.lang.Double",
  "java.lang.Number"
]);
const TEXT = new Set(["java.lang.String", "java.lang.CharSequence", "java.lang.Character"]);
const SEQUENCES = new Set([
  "java.util.List",
  "java.util.Collection",
  "java.util.Set",
  "java.lang.Iterable",
  "java.util.ArrayList"
]);
const MAPS = new Set(["java.util.Map", "java.util.HashMap", "java.util.LinkedHashMap"]);

/** What rendering a type needs to know about the classes the typings cover. */
export interface TypeContext {
  /** The identifier of a class that has typings (recording that the file imports it), or nothing. */
  reference(className: string): string | undefined;
  /** Whether the class is an enum, which crosses as the name of its constant. */
  isEnum(className: string): boolean;
}

function renderClass({
  name,
  args,
  context,
  isParameter
}: {
  name: string;
  args: readonly SigType[];
  context: TypeContext;
  isParameter: boolean;
}): string {
  if (TEXT.has(name)) {
    return "string";
  }

  if (BOXED_NUMBERS.has(name)) {
    return "number";
  }

  if (name === "java.lang.Boolean") {
    return "boolean";
  }

  if (name === "java.lang.Object") {
    return "unknown";
  }

  const [first, second] = args;
  if (SEQUENCES.has(name)) {
    const element = first
      ? renderType({
          type: first,
          context,
          isParameter
        })
      : "unknown";
    return isParameter ? `readonly (${element})[]` : `(${element})[]`;
  }

  if (MAPS.has(name)) {
    const key = first
      ? renderType({
          type: first,
          context,
          isParameter
        })
      : "unknown";
    const value = second
      ? renderType({
          type: second,
          context,
          isParameter
        })
      : "unknown";
    return `Map<${key}, ${value}>`;
  }

  if (context.isEnum(name)) {
    return "string";
  }

  return context.reference(name) ?? `JavaObject<${JSON.stringify(name)}>`;
}

/**
 * A type of a member as a plugin sees it: numbers, strings and booleans by value, lists as arrays, maps as `Map`,
 * enums as the name of the constant, a class with typings by its interface, any other class as an opaque handle.
 *
 * @param options - The type, what the typings cover, and whether it is a parameter (which may be read-only).
 * @returns TypeScript source for it.
 */
export function renderType({
  type,
  context,
  isParameter
}: {
  type: SigType;
  context: TypeContext;
  isParameter: boolean;
}): string {
  switch (type.kind) {
    case "primitive":
      if (NUMBERS.has(type.name)) {
        return "number";
      }

      return type.name === "char" ? "string" : type.name;
    case "array":
      return `${isParameter ? "readonly " : ""}(${renderType({
        type: type.element,
        context,
        isParameter
      })})[]`;
    case "class":
      return renderClass({
        name: type.name,
        args: type.args,
        context,
        isParameter
      });
    case "unknown":
      return "unknown";
  }
}
