import { HOT_BASE_TYPES, UNUSABLE_BASE_TYPES } from "#src/extensions/policy/policy-table.js";
import { PointKind } from "#src/metadata/model.js";
import type { BeanAttribute, ExtensionPoint, Model } from "#src/metadata/model.js";

// Which extension point an extension is for, and what the model says it takes:
// every refusal names the point and the fix.

const PLATFORM_PREFIX = "com.intellij.";
/** The platform's own modules that declare points, each with the module a plugin using them depends on (none for the core). */
const PLATFORM_MODULES: Readonly<Record<string, string | undefined>> = {
  "com.intellij": undefined,
  "com.intellij.platform.vcs": "com.intellij.modules.vcs"
};
const DEFAULT_CLASS_ATTRIBUTE = "implementation";
const NEAREST_COUNT = 4;
// Sorts a name that contains what was written before every one that merely resembles it.
const CONTAINS_BONUS = 100;

/** What `extensions: { ... }` in the config may say. */
export interface PointRules {
  /** Allows points and base types marked `@ApiStatus.Internal`, which the Marketplace verifier rejects. */
  readonly allowInternal?: boolean | undefined;
}

/** An extension point as the generated class needs it. */
export interface ResolvedPoint {
  readonly name: string;
  readonly baseType: string;
  readonly isAbstractClass: boolean;
  /** Whether the generated class implements the base type, or else extends it and calls its constructor. */
  readonly isInterface: boolean;
  /** The element of `plugin.xml`, inside `<extensions defaultExtensionNs="com.intellij">`. */
  readonly element: string;
  /** The attribute that names the generated class (`implementation`, or a bean's `factoryClass`). */
  readonly classAttribute: string;
  /** The other attributes of the element: what the extension must give and what it may. */
  readonly attributes: readonly BeanAttribute[];
  /** A module the plugin must depend on to use the point, when the point is not in the core. */
  readonly dependency: string | undefined;
}

function distance({ left, right }: { left: string; right: string }) {
  const row = Array.from({ length: right.length + 1 }, (_unused, index) => index);
  for (const [i, leftCharacter] of Array.from(left).entries()) {
    let diagonal = row[0] ?? 0;
    row[0] = i + 1;
    for (const [j, rightCharacter] of Array.from(right).entries()) {
      const above = row[j + 1] ?? 0;
      row[j + 1] = Math.min(above + 1, (row[j] ?? 0) + 1, diagonal + (leftCharacter === rightCharacter ? 0 : 1));
      diagonal = above;
    }
  }

  return row[right.length] ?? 0;
}

/**
 * The point names closest to one that is not in the model.
 *
 * @param options - The model and the name that was written.
 * @returns Up to four names.
 */
function nearestNames({ model, name }: { model: Model; name: string }) {
  const wanted = name.toLowerCase();
  return model.extensionPoints
    .map(point => ({
      name: point.name,
      score:
        distance({
          left: point.name.toLowerCase(),
          right: wanted
        }) - (point.name.toLowerCase().includes(wanted) ? CONTAINS_BONUS : 0)
    }))
    .toSorted((first, second) => first.score - second.score)
    .slice(0, NEAREST_COUNT)
    .map(candidate => candidate.name);
}

function classAttributeOf(point: ExtensionPoint) {
  const classes = point.attributes.filter(attribute => attribute.implements !== undefined);
  return classes.length === 1 ? classes[0] : undefined;
}

function refuse({ name, reason }: { name: string; reason: string }): never {
  throw new Error(`extension point ${name}: ${reason}`);
}

/**
 * Looks a point up and checks it can be implemented.
 *
 * @param options - The model, the point's name and the config's rules.
 * @returns What the generator needs; throws an error naming the point and the fix when it is unknown, internal,
 *   not a class, or declared outside the platform.
 */
export function resolvePoint({
  model,
  name,
  rules = {}
}: {
  model: Model;
  name: string;
  rules?: PointRules | undefined;
}) {
  const point = model.extensionPoints.find(candidate => candidate.name === name);
  if (point === undefined) {
    return refuse({
      name,
      reason: `the IDE (${model.build}) has no such point; did you mean ${nearestNames({
        model,
        name
      }).join(", ")}?`
    });
  }

  const isOutsidePlatform = !(point.declaringPlugin in PLATFORM_MODULES) || !name.startsWith(PLATFORM_PREFIX);
  if (isOutsidePlatform) {
    return refuse({
      name,
      reason: `it is declared by ${point.declaringPlugin}; only points of the platform core and its VCS module are supported, since the generated class compiles against the platform alone`
    });
  }

  const isAllowedInternal = rules.allowInternal === true;
  const isInternal = point.apiStatus.includes("internal");
  if (isInternal && !isAllowedInternal) {
    return refuse({
      name,
      reason:
        "it is @ApiStatus.Internal, which the Marketplace verifier rejects; set `extensions: { allowInternal: true }` in the config to use it anyway"
    });
  }

  const classAttribute = point.kind === PointKind.BEAN ? classAttributeOf(point) : undefined;
  const baseType = point.kind === PointKind.BEAN ? classAttribute?.implements : point.baseType;
  const isClass =
    point.kind === PointKind.INTERFACE || point.kind === PointKind.ABSTRACT_CLASS || classAttribute !== undefined;
  const isUnusable = !isClass || baseType === undefined;
  if (isUnusable) {
    return refuse({
      name,
      reason:
        point.kind === PointKind.CLASS
          ? "its base type is a concrete class, which the model does not say is open; extend it with a Kotlin class of your own"
          : "it takes XML attributes only, no class: declare it under `declarative` in intellij-svelte.config.ts"
    });
  }

  const baseModel = model.types.find(candidate => candidate.name === baseType);
  if (baseModel?.apiStatus.includes("nonExtendable") === true) {
    return refuse({
      name,
      reason: `${baseType} is @ApiStatus.NonExtendable: the platform forbids implementing it`
    });
  }

  const isBaseInternal = baseModel?.apiStatus.includes("internal") === true;
  if (isBaseInternal && !isAllowedInternal) {
    return refuse({
      name,
      reason: `${baseType} is @ApiStatus.Internal; set \`extensions: { allowInternal: true }\` in the config to use it anyway`
    });
  }

  const unusable = UNUSABLE_BASE_TYPES.get(baseType);
  if (unusable !== undefined) {
    return refuse({
      name,
      reason: `${baseType} ${unusable}`
    });
  }

  const hot = HOT_BASE_TYPES.find(({ pattern }) => pattern.test(baseType));
  if (hot !== undefined) {
    return refuse({
      name,
      reason: `${baseType} is called on every keystroke, token or element, so it cannot wait for Node; use ${hot.substitute}`
    });
  }

  const resolved: ResolvedPoint = {
    name,
    baseType,
    isAbstractClass: baseModel?.kind === "abstractClass",
    isInterface: baseModel?.kind === "interface",
    element: name.slice(PLATFORM_PREFIX.length),
    classAttribute: classAttribute?.name ?? DEFAULT_CLASS_ATTRIBUTE,
    attributes: point.attributes.filter(attribute => attribute.name !== classAttribute?.name),
    dependency: PLATFORM_MODULES[point.declaringPlugin]
  };
  return resolved;
}
