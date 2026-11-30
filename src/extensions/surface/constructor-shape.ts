import type { Surface } from "./surface.ts";

// How the generated class constructs its base type. The generated class itself takes no constructor arguments, the
// simplest of the shapes the platform accepts for an extension (`()`, `(CoroutineScope)`, `(Application)`,
// `(Application, CoroutineScope)`), which every point accepts.

const ZEROS: ReadonlyMap<string, string> = new Map([
  ["Boolean", "false"],
  ["Byte", "0.toByte()"],
  ["Short", "0.toShort()"],
  ["Int", "0"],
  ["Long", "0L"],
  ["Float", "0f"],
  ["Double", "0.0"],
  ["Char", "' '"],
  ["String", '""']
]);

/**
 * The arguments the generated class gives its base type's constructor: none
 * when the base has a constructor without parameters, else the first
 * constructor whose parameters are all numbers, booleans, strings or nullable.
 *
 * @param surface - The base type's surface.
 * @returns The arguments as Kotlin source, or why no constructor can be called without values from the user.
 */
export function baseConstructorArguments(surface: Surface) {
  // An interface has no constructor in the model
  if (surface.constructors.length === 0 || surface.constructors.some(parameters => parameters.length === 0)) {
    return { arguments: [] };
  }

  for (const parameters of surface.constructors) {
    const values = parameters.map(({ type, isNullable }) => (isNullable ? "null" : ZEROS.get(type)));
    if (values.every((value): value is string => value !== undefined)) {
      return { arguments: values };
    }
  }

  const shown = surface.constructors
    .map(parameters => `(${parameters.map(({ type }) => type).join(", ")})`)
    .join(" or ");
  return { reason: `its constructor needs objects of the IDE (${shown}) that the generated class cannot make up` };
}
