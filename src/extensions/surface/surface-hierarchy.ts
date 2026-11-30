import { parseClassSignature } from "#src/extensions/jvm/jvm-signature.js";
import { kotlinType, UnsupportedError } from "#src/extensions/jvm/kotlin-types.js";
import type { ClassArity, TypeEnvironment } from "#src/extensions/jvm/kotlin-types.js";
import type { Model } from "#src/metadata/model.js";

/** A type of the metadata model. */
export type ModelType = Model["types"][number];

const NO_TEXTS: readonly string[] = [];

/** Types that carry no abstract member a generated class would have to implement. */
const MARKER_TYPES = new Set(["java.lang.Object", "java.util.EventListener", "java.lang.Cloneable"]);
// Java library classes the model does not carry that are generic.
const LIBRARY_ARITY: ReadonlyMap<string, number> = new Map([
  ["java.lang.Class", 1],
  ["java.lang.Enum", 1],
  ["java.util.Comparator", 1],
  ["java.util.function.Consumer", 1],
  ["java.util.function.Supplier", 1],
  ["java.util.function.Predicate", 1],
  ["java.util.function.Function", 2]
]);

/** A type of the hierarchy with what its type variables stand for. */
export interface Visit {
  readonly type: ModelType;
  readonly environment: TypeEnvironment;
}

/**
 * How many type arguments each class takes, so a raw use is written with stars.
 *
 * @param model - The metadata model.
 * @returns The lookup: the model's classes by their signature, a few Java library classes by table, else none.
 */
export function classArity(model: Model) {
  const arities = new Map(
    model.types.map(type => [
      type.name,
      type.signature === undefined ? 0 : parseClassSignature(type.signature).formals.length
    ])
  );
  function arity(name: string) {
    return arities.get(name) ?? LIBRARY_ARITY.get(name) ?? 0;
  }

  return arity;
}

/** What a type's type variables stand for, given the Kotlin text of the arguments it is extended with. */
export function environmentOf({ type, texts }: { type: ModelType; texts: readonly string[] }) {
  const formals = type.signature === undefined ? [] : parseClassSignature(type.signature).formals;
  return new Map(formals.map((formal, index) => [formal.name, texts[index] ?? "Any"]));
}

/**
 * The type arguments a generated class gives its base type: each type parameter's bound, or `Any`.
 *
 * @param type - The base type.
 * @returns One Kotlin text per type parameter; throws `UnsupportedError` for a bound that refers to its own parameter.
 */
export function boundTexts(type: ModelType) {
  const formals = type.signature === undefined ? [] : parseClassSignature(type.signature).formals;
  return formals.map(formal => {
    const bound = formal.bounds[0];
    if (bound === undefined || (bound.kind === "class" && bound.name === "java.lang.Object")) {
      return "Any";
    }

    try {
      return kotlinType({
        type: bound,
        environment: new Map()
      });
    } catch {
      throw new UnsupportedError(`${type.name} has a type parameter ${formal.name} whose bound refers to itself`);
    }
  });
}

/**
 * Walks a type and everything it extends, superclass first, each with what its type variables stand for.
 *
 * @param options - The model's types by name, where to start, and how to write raw classes.
 * @returns The types in visiting order; throws `UnsupportedError` for a Java library supertype the model lacks.
 */
export function visitHierarchy({
  types,
  start,
  arity
}: {
  types: ReadonlyMap<string, ModelType>;
  start: Visit;
  arity: ClassArity;
}) {
  const visits: Visit[] = [];
  const seen = new Set<string>();
  function walk(visit: Visit) {
    if (seen.has(visit.type.name)) {
      return;
    }

    seen.add(visit.type.name);
    visits.push(visit);
    const signature = visit.type.signature === undefined ? undefined : parseClassSignature(visit.type.signature);
    const parents =
      signature === undefined
        ? visit.type.superTypes.map(name => ({
            name,
            texts: NO_TEXTS
          }))
        : signature.superTypes.flatMap(parent =>
            parent.kind === "class"
              ? [
                  {
                    name: parent.name,
                    texts: parent.args.map(argument =>
                      argument.type === undefined
                        ? "Any"
                        : kotlinType({
                            type: argument.type,
                            environment: visit.environment,
                            arity
                          })
                    )
                  }
                ]
              : []
          );
    for (const parent of parents) {
      const parentType = types.get(parent.name);
      if (parentType === undefined) {
        if (!MARKER_TYPES.has(parent.name)) {
          throw new UnsupportedError(
            `${visit.type.name} extends ${parent.name}, a Java library type whose abstract methods the model does not list`
          );
        }

        continue;
      }

      walk({
        type: parentType,
        environment: environmentOf({
          type: parentType,
          texts: parent.texts
        })
      });
    }
  }

  walk(start);
  return visits;
}
