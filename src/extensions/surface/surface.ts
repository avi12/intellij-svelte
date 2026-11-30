import { parseMethodSignature } from "#src/extensions/jvm/jvm-signature.js";
import { kotlinType, UnsupportedError } from "#src/extensions/jvm/kotlin-types.js";
import type { Model } from "#src/metadata/model.js";

import { boundTexts, classArity, environmentOf, visitHierarchy } from "./surface-hierarchy.ts";
import type { Visit } from "./surface-hierarchy.ts";
import { describeMember } from "./surface-member.ts";
import type { SurfaceMember } from "./surface-member.ts";

// What a generated class can say about a base type: its members across the
// whole hierarchy, each with its types already written in Kotlin.

export type { SurfaceMember } from "./surface-member.ts";

const CONSTRUCTOR = "<init>";
const HIDDEN_NAME = /[$-]/u;

/** The members of a base type, and what its generated class must say to extend it. */
export interface Surface {
  /** The base type with its type arguments, as the supertype clause writes it (`Base<Any>`). */
  readonly supertype: string;
  readonly members: readonly SurfaceMember[];
  /** The Kotlin text of the arguments a constructor of the base type takes, per constructor. */
  readonly constructors: readonly (readonly {
    readonly type: string;
    readonly isNullable: boolean;
  }[])[];
}

function trackInterface({
  fromInterface,
  key,
  isInterface
}: {
  fromInterface: Set<string>;
  key: string;
  isInterface: boolean;
}) {
  if (isInterface) {
    fromInterface.add(key);
    return;
  }

  fromInterface.delete(key);
}

function collect({ visits, arity }: { visits: readonly Visit[]; arity: ReturnType<typeof classArity> }) {
  const byKey = new Map<string, SurfaceMember>();
  // A final method of a subclass keeps the one of its superclass, which it overrides, from being overridden again.
  const sealed = new Set<string>();
  const fromInterface = new Set<string>();
  for (const { type, environment } of visits) {
    for (const member of type.members) {
      const key = `${member.name}${member.jvmDescriptor.slice(0, member.jvmDescriptor.indexOf(")"))}`;
      if (member.isFinal === true) {
        sealed.add(key);
      }

      const isHidden =
        member.isStatic ||
        member.isFinal === true ||
        member.name === CONSTRUCTOR ||
        HIDDEN_NAME.test(member.name) ||
        sealed.has(key);
      if (isHidden) {
        continue;
      }

      const known = byKey.get(key);
      // A class's own method implements an interface's abstract one, but not an abstract one the class redeclares.
      const isImplementedByAClass =
        known?.isAbstract === true && fromInterface.has(key) && !member.isAbstract && type.kind !== "interface";
      if (known === undefined || isImplementedByAClass) {
        trackInterface({
          fromInterface,
          key,
          isInterface: type.kind === "interface"
        });
        byKey.set(
          key,
          describeMember({
            member,
            owner: type.name,
            environment,
            arity
          })
        );
      }
    }
  }

  return [...byKey.values()];
}

/**
 * The members of a base type across its whole hierarchy.
 *
 * @param options - The model and the base type's name.
 * @returns The members to override or leave alone, and the supertype clause and constructors; throws
 *   `UnsupportedError` when the hierarchy cannot be extended (a recursive bound, a Java library supertype).
 */
export function buildSurface({ model, baseType }: { model: Model; baseType: string }) {
  const types = new Map(model.types.map(type => [type.name, type]));
  const base = types.get(baseType);
  if (base === undefined) {
    throw new UnsupportedError(`${baseType} is not in the metadata model`);
  }

  const arity = classArity(model);
  const texts = boundTexts(base);
  const environment = environmentOf({
    type: base,
    texts
  });
  const visits = visitHierarchy({
    types,
    start: {
      type: base,
      environment
    },
    arity
  });
  const surface: Surface = {
    supertype: `${baseType.replaceAll("$", ".")}${texts.length === 0 ? "" : `<${texts.join(", ")}>`}`,
    members: collect({
      visits,
      arity
    }),
    constructors: base.members
      .filter(member => member.name === CONSTRUCTOR)
      .map(member =>
        parseMethodSignature(member.signature ?? member.jvmDescriptor).parameters.map((type, index) => ({
          type: kotlinType({
            type,
            environment,
            arity
          }),
          isNullable: member.parameters[index]?.isNullable === true
        }))
      )
  };
  return surface;
}
