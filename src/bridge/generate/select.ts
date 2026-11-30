import { ApiStatus } from "#src/metadata/model.js";
import type { Model } from "#src/metadata/model.js";

type ModelType = Model["types"][number];
type ModelMember = ModelType["members"][number];

const RESERVED_IDENTIFIERS = new Set([
  "Array",
  "Boolean",
  "Date",
  "Error",
  "Function",
  "Iterable",
  "Iterator",
  "JavaObject",
  "Map",
  "Number",
  "Object",
  "Partial",
  "Promise",
  "Readonly",
  "Record",
  "Set",
  "String",
  "Symbol",
  "Topic",
  "javaClass"
]);
const SYNTHETIC_NAME = /\$(?:\d|Companion|DefaultImpls|WhenMappings)|^access\$|\$lambda|lambda\$/u;
const RECURSIVE_SUFFIX = ".**";
const SINGLE_PACKAGE_SUFFIX = ".*";
const NESTED_SEPARATOR = /\$/gu;
const NOT_COVERED_PREFIXES = ["kotlin.", "kotlinx."];

/** A class the typings cover: where its module is and what its interface is called. */
export interface CoveredClass {
  readonly type: ModelType;
  readonly identifier: string;
  /** The module path without extension, like `com/intellij/openapi/project/Project`. */
  readonly path: string;
}

/** Which classes get typings: package patterns (`a.b.*` for one package, `a.b.**` for it and below) and exact names. */
export interface Selection {
  readonly packages?: readonly string[];
  readonly classes?: readonly string[];
}

function packageOf(className: string) {
  return className.slice(0, Math.max(0, className.lastIndexOf(".")));
}

function matchesPackage({ className, pattern }: { className: string; pattern: string }) {
  const owner = packageOf(className);
  if (pattern.endsWith(".**")) {
    const root = pattern.slice(0, pattern.length - RECURSIVE_SUFFIX.length);
    return owner === root || owner.startsWith(`${root}.`);
  }

  return pattern.endsWith(".*") && owner === pattern.slice(0, pattern.length - SINGLE_PACKAGE_SUFFIX.length);
}

/** Whether a member crosses the bridge: not internal, not override-only (the host refuses both), not a Kotlin suspend. */
export function isCallable(member: ModelMember) {
  const isHiddenStatus =
    member.apiStatus.includes(ApiStatus.INTERNAL) || member.apiStatus.includes(ApiStatus.OVERRIDE_ONLY);
  const isSynthetic = member.name !== "<init>" && (member.name.includes("$") || member.name === "<clinit>");
  return !isHiddenStatus && !isSynthetic && !member.isSuspend;
}

/** The identifier of a class in TypeScript: its simple name, nested classes joined by `_`, a clash with a global suffixed. */
function identifierOf(className: string) {
  const simple = className.slice(className.lastIndexOf(".") + 1).replaceAll(NESTED_SEPARATOR, "_");
  return RESERVED_IDENTIFIERS.has(simple) ? `${simple}_` : simple;
}

function isCoverable(type: ModelType) {
  const isInternal = type.apiStatus.includes(ApiStatus.INTERNAL);
  const isNotCovered = NOT_COVERED_PREFIXES.some(prefix => type.name.startsWith(prefix));
  return !isInternal && !isNotCovered && !SYNTHETIC_NAME.test(type.name) && type.kind !== "annotation";
}

/**
 * Picks the classes of a model that get typings: those the selection names, and every supertype of them that the
 * model has, so an interface can extend what it extends. Enums are left out; they cross as names.
 *
 * @param options - The model and the selection.
 * @returns The covered classes, by full name, in a stable order.
 */
export function selectClasses({ model, selection }: { model: Model; selection: Selection }) {
  const byName = new Map(model.types.map(type => [type.name, type]));
  const wanted = new Set<string>();
  const exact = new Set(selection.classes ?? []);
  for (const type of model.types) {
    const isNamed = exact.has(type.name);
    const isInPackage = (selection.packages ?? []).some(pattern =>
      matchesPackage({
        className: type.name,
        pattern
      })
    );
    const isSelected = (isNamed || isInPackage) && isCoverable(type);
    if (isSelected) {
      wanted.add(type.name);
    }
  }

  const queue = [...wanted];
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    for (const superName of byName.get(name)?.superTypes ?? []) {
      const superType = byName.get(superName);
      const isNew = superType !== undefined && !wanted.has(superName);
      if (superType && isNew && isCoverable(superType)) {
        wanted.add(superName);
        queue.push(superName);
      }
    }
  }

  const covered = new Map<string, CoveredClass>();
  for (const name of [...wanted].toSorted()) {
    const type = byName.get(name);
    if (type && type.kind !== "enum") {
      covered.set(name, {
        type,
        identifier: identifierOf(name),
        path: name.replaceAll(".", "/").replaceAll(NESTED_SEPARATOR, "_")
      });
    }
  }

  return covered;
}
