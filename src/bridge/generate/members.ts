import { ApiStatus } from "#src/metadata/model.js";
import type { Model } from "#src/metadata/model.js";

import { renderType } from "./render/ts-type.ts";
import type { TypeContext } from "./render/ts-type.ts";
import { isCallable } from "./select.ts";
import type { CoveredClass } from "./select.ts";
import { parseMethodSignature } from "./signature.ts";

/** A method, constructor or static of a class of the metadata model. */
export type ModelMember = Model["types"][number]["members"][number];

/** The rendered overloads of each member name of a class: one text per distinct signature. */
export type MemberTexts = Map<string, string[]>;

const RESERVED_PARAMETERS = new Set([
  "default",
  "function",
  "class",
  "new",
  "delete",
  "in",
  "var",
  "let",
  "enum",
  "this"
]);
const CONSTRUCTOR = "<init>";
// Kotlin names a synthetic setter parameter `<set-?>`: anything that is not a plain identifier gets a positional name
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/u;

function describeStatus(member: ModelMember) {
  if (member.apiStatus.includes(ApiStatus.DEPRECATED) || member.apiStatus.includes(ApiStatus.OBSOLETE)) {
    return ["  /** @deprecated */"];
  }

  return member.apiStatus.includes(ApiStatus.EXPERIMENTAL) ? ["  /** @experimental */"] : [];
}

function parameterNames({ member, count }: { member: ModelMember; count: number }) {
  const names = Array.from({ length: count }, (_, index) => {
    const name = member.parameters.length === count ? member.parameters[index]?.name : undefined;
    return name === undefined || RESERVED_PARAMETERS.has(name) || !IDENTIFIER.test(name) ? `arg${index}` : name;
  });
  return new Set(names).size === names.length ? names : names.map((_, index) => `arg${index}`);
}

function renderParameters({
  member,
  context,
  isParameter
}: {
  member: ModelMember;
  context: TypeContext;
  isParameter: boolean;
}) {
  const sig = parseMethodSignature(member.signature ?? member.jvmDescriptor);
  const names = parameterNames({
    member,
    count: sig.parameters.length
  });
  const parameters = sig.parameters.map((type, index) => {
    const isNullable = member.parameters.length === sig.parameters.length && member.parameters[index]?.isNullable;
    const rendered = renderType({
      type,
      context,
      isParameter
    });
    return `${names[index]}: ${rendered}${isNullable ? " | null" : ""}`;
  });
  return {
    parameters: parameters.join(", "),
    result: sig.result
  };
}

/** A method of an instance, or a static, or a constructor (`new`, answering the class itself), as a call. */
export function renderMethod({ member, context, self }: { member: ModelMember; context: TypeContext; self: string }) {
  const { parameters, result } = renderParameters({
    member,
    context,
    isParameter: true
  });
  const isConstructor = member.name === CONSTRUCTOR;
  const rendered = isConstructor
    ? self
    : renderType({
        type: result,
        context,
        isParameter: false
      });
  const answer = member.isReturnNullable && !isConstructor ? `${rendered} | null` : rendered;
  // Quoted: a bare `new()` in an interface is a construct signature, which no object property has
  const name = isConstructor ? '"new"' : member.name;
  return [...describeStatus(member), `  ${name}(${parameters}): Promise<${answer}>;`].join("\n");
}

/** A method of a listener, as the IDE calls it: the plugin receives the arguments and answers nothing. */
function renderEvent({ member, context }: { member: ModelMember; context: TypeContext }) {
  const { parameters } = renderParameters({
    member,
    context,
    isParameter: false
  });
  return `  ${member.name}(${parameters}): void;`;
}

function sortMembers(members: readonly ModelMember[]) {
  return members.toSorted(
    (left, right) =>
      left.name.localeCompare(right.name, "en") || left.jvmDescriptor.localeCompare(right.jvmDescriptor, "en")
  );
}

/** The callable members of a class: the instance ones and the statics (a constructor counting as `new`) apart. */
export function callableMembers({ type, isInstantiable }: { type: CoveredClass["type"]; isInstantiable: boolean }) {
  const members = sortMembers(type.members.filter(isCallable));
  return {
    instance: members.filter(member => !member.isStatic && member.name !== CONSTRUCTOR),
    statics: members.filter(member => member.isStatic || (member.name === CONSTRUCTOR && isInstantiable))
  };
}

function group(entries: readonly (readonly [string, string])[]) {
  const texts: MemberTexts = new Map();
  for (const [name, text] of entries) {
    const list = texts.get(name) ?? [];
    if (!list.includes(text)) {
      list.push(text);
    }

    texts.set(name, list);
  }

  return texts;
}

/** What an instance of a class can be called with, by member name, one rendered text per distinct signature. */
export function instanceTexts({ covered, context }: { covered: CoveredClass; context: TypeContext }) {
  const { instance } = callableMembers({
    type: covered.type,
    isInstantiable: false
  });
  return group(
    instance.map(member => [
      member.name,
      renderMethod({
        member,
        context,
        self: covered.identifier
      })
    ])
  );
}

/** The classes with typings that a class extends, directly or not, each once, nearest first. */
export function superClosure({ covered, all }: { covered: CoveredClass; all: ReadonlyMap<string, CoveredClass> }) {
  const found = new Map<string, CoveredClass>();
  const queue = [...covered.type.superTypes];
  for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
    const target = all.get(name);
    const isNew = target !== undefined && !found.has(name);
    if (target && isNew) {
      found.set(name, target);
      queue.push(...target.type.superTypes);
    }
  }

  return [...found.values()];
}

/**
 * Whether extending the typed supertypes would make TypeScript refuse the interface: two of the classes in the
 * hierarchy give the same member name different signatures (a narrower return type, say).
 */
export function isConflicting(sources: readonly MemberTexts[]) {
  const names = new Set(sources.flatMap(source => [...source.keys()]));
  return [...names].some(name => {
    const variants = sources.flatMap(source => {
      const texts = source.get(name);
      return texts ? [texts.toSorted().join("\n")] : [];
    });
    return new Set(variants).size > 1;
  });
}

/** Every overload of every name across the sources, once each. */
export function mergeTexts(sources: readonly MemberTexts[]) {
  return group(
    sources.flatMap(source => [...source].flatMap(([name, texts]) => texts.map(text => [name, text] as const)))
  );
}

/** What a listener of a class may implement, by member name. */
export function eventTexts({ covered, context }: { covered: CoveredClass; context: TypeContext }) {
  const { instance } = callableMembers({
    type: covered.type,
    isInstantiable: false
  });
  return group(
    instance.map(member => [
      member.name,
      renderEvent({
        member,
        context
      })
    ])
  );
}
