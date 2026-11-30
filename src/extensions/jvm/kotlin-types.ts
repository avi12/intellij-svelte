import type { JvmType, TypeArgument } from "./jvm-signature.ts";

/** How many type arguments a class takes; a raw use of a generic class is written with stars. */
export type ClassArity = (name: string) => number;

/** What a type variable stands for in the generated class: the Kotlin text its type argument is written as. */
export type TypeEnvironment = ReadonlyMap<string, string>;

/** A type or member the generated Kotlin cannot spell; the message says why, for the build error. */
export class UnsupportedError extends Error {}

const PRIMITIVE_NAMES: Readonly<Record<string, string>> = {
  Z: "Boolean",
  B: "Byte",
  C: "Char",
  S: "Short",
  I: "Int",
  J: "Long",
  F: "Float",
  D: "Double",
  V: "Unit"
};

// Java names Kotlin has its own type for; every other class is written by its full name.
const KOTLIN_NAMES: ReadonlyMap<string, string> = new Map([
  ["java.lang.Object", "Any"],
  ["java.lang.String", "String"],
  ["java.lang.CharSequence", "CharSequence"],
  ["java.lang.Number", "Number"],
  ["java.lang.Integer", "Int"],
  ["java.lang.Long", "Long"],
  ["java.lang.Short", "Short"],
  ["java.lang.Byte", "Byte"],
  ["java.lang.Character", "Char"],
  ["java.lang.Boolean", "Boolean"],
  ["java.lang.Double", "Double"],
  ["java.lang.Float", "Float"],
  ["java.lang.Iterable", "Iterable"],
  ["java.lang.Comparable", "Comparable"],
  ["java.lang.Throwable", "Throwable"],
  ["java.util.Collection", "Collection"],
  ["java.util.List", "List"],
  ["java.util.Set", "Set"],
  ["java.util.Map", "Map"],
  ["java.util.Map$Entry", "Map.Entry"],
  ["java.util.Iterator", "Iterator"],
  ["java.util.ListIterator", "ListIterator"],
  ["kotlin.Unit", "Unit"]
]);
// Declaration-site variance: `List<out X>` is only a redundant way to say `List<X>`.
const COVARIANT = new Set(["List", "Set", "Collection", "Iterable", "Iterator", "ListIterator", "Map.Entry"]);
// A Java wildcard `? super X` on a collection is only expressible on the mutable Kotlin type.
const MUTABLE_NAMES: ReadonlyMap<string, string> = new Map([
  ["Collection", "MutableCollection"],
  ["List", "MutableList"],
  ["Set", "MutableSet"],
  ["Iterable", "MutableIterable"]
]);
const FUNCTION_TYPE = /^kotlin\.jvm\.functions\.Function(\d+)$/u;

function argumentText({
  argument,
  environment,
  arity,
  isCovariant,
  isFunction = false
}: {
  argument: TypeArgument;
  environment: TypeEnvironment;
  arity: ClassArity;
  isCovariant: boolean;
  isFunction?: boolean;
}) {
  if (argument.variance === "star" || argument.type === undefined) {
    return "*";
  }

  const text = kotlinType({
    type: argument.type,
    environment,
    arity
  });
  if (isFunction || argument.variance === "invariant" || (argument.variance === "out" && isCovariant)) {
    return text;
  }

  return `${argument.variance} ${text}`;
}

function classText({
  name,
  args,
  environment,
  arity
}: {
  name: string;
  args: readonly TypeArgument[];
  environment: TypeEnvironment;
  arity: ClassArity;
}) {
  const functionArity = FUNCTION_TYPE.exec(name)?.[1];
  if (functionArity !== undefined) {
    const types = args.map(argument =>
      argumentText({
        argument,
        environment,
        arity,
        isCovariant: true,
        isFunction: true
      })
    );
    return `(${types.slice(0, -1).join(", ")}) -> ${types.at(-1) ?? "Unit"}`;
  }

  const kotlin = KOTLIN_NAMES.get(name) ?? name.replaceAll("$", ".");
  if (args.length === 0) {
    const stars = Array.from({ length: arity(name) }, () => "*");
    return stars.length === 0 ? kotlin : `${kotlin}<${stars.join(", ")}>`;
  }

  const isCovariant = COVARIANT.has(kotlin);
  const hasContravariantArgument = args.some(argument => argument.variance === "in");
  const written = hasContravariantArgument ? (MUTABLE_NAMES.get(kotlin) ?? kotlin) : kotlin;
  return `${written}<${args
    .map(argument =>
      argumentText({
        argument,
        environment,
        arity,
        isCovariant: isCovariant && written === kotlin
      })
    )
    .join(", ")}>`;
}

/**
 * A JVM type as Kotlin source.
 *
 * @param options - The type, and what each type variable of the class stands for.
 * @returns The type written out in full (no imports); throws `UnsupportedError` for a type variable that has no
 *   entry, which is one of a generic method.
 */
export function kotlinType({
  type,
  environment,
  arity = () => 0
}: {
  type: JvmType;
  environment: TypeEnvironment;
  arity?: ClassArity;
}): string {
  if (type.kind === "primitive") {
    return PRIMITIVE_NAMES[type.code] ?? "Unit";
  }

  if (type.kind === "variable") {
    const bound = environment.get(type.name);
    if (bound === undefined) {
      throw new UnsupportedError(`the type variable ${type.name} belongs to a generic method`);
    }

    return bound;
  }

  if (type.kind === "array") {
    const element = kotlinType({
      type: type.element,
      environment,
      arity
    });
    return type.element.kind === "primitive" ? `${element}Array` : `Array<${element}>`;
  }

  return classText({
    name: type.name,
    args: type.args,
    environment,
    arity
  });
}
