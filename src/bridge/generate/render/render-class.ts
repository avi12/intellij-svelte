import {
  callableMembers,
  eventTexts,
  instanceTexts,
  isConflicting,
  mergeTexts,
  renderMethod,
  superClosure
} from "#src/bridge/generate/members.js";
import type { MemberTexts } from "#src/bridge/generate/members.js";
import type { CoveredClass } from "#src/bridge/generate/select.js";
import type { Model } from "#src/metadata/model.js";

import type { ImportStyle } from "./import-style.ts";
import type { TypeContext } from "./ts-type.ts";

/** A listener topic of the model, which the class of its listener interface exposes as `TOPIC`. */
export interface TopicSpec {
  readonly topicClass: string;
  readonly topicField: string;
  readonly listenerClass: string;
  readonly scope: "project" | "application";
}

/** The classes a module imports: by identifier, where they live and whether the package has them, not this project. */
type Imports = Map<
  string,
  {
    path: string;
    isExternal: boolean;
  }
>;

function createContext({
  all,
  external,
  enums,
  identifier,
  imports
}: {
  all: ReadonlyMap<string, CoveredClass>;
  external: ReadonlyMap<string, CoveredClass>;
  enums: ReadonlySet<string>;
  identifier: string;
  imports: Imports | undefined;
}) {
  return {
    reference(className) {
      const own = all.get(className);
      const target = own ?? external.get(className);
      if (target && target.identifier !== identifier) {
        imports?.set(target.identifier, {
          path: target.path,
          isExternal: own === undefined
        });
      }

      return target?.identifier;
    },
    isEnum: className => enums.has(className)
  } satisfies TypeContext;
}

function lines(texts: MemberTexts) {
  return [...texts.entries()]
    .toSorted(([left], [right]) => left.localeCompare(right, "en"))
    .flatMap(([, list]) => list);
}

function renderStatics({
  covered,
  context,
  topic,
  isOverloadPinned
}: {
  covered: CoveredClass;
  context: TypeContext;
  topic: TopicSpec | undefined;
  isOverloadPinned: boolean;
}) {
  const { identifier, type } = covered;
  const { statics } = callableMembers({
    type,
    isInstantiable: type.kind === "class"
  });
  const methods = [
    ...new Set(
      statics.map(member =>
        renderMethod({
          member,
          context,
          self: identifier
        })
      )
    )
  ];
  const groups = Object.entries(Object.groupBy(statics, member => (member.name === "<init>" ? "new" : member.name)));
  const table = groups.map(
    ([name, group]) =>
      `${JSON.stringify(name)}: [${(group ?? []).map(member => JSON.stringify(member.jvmDescriptor)).join(", ")}]`
  );
  const hasValue = methods.length > 0 || topic !== undefined;
  const code = hasValue
    ? [
        "",
        `interface ${identifier}Statics {`,
        ...(topic ? [`  readonly TOPIC: Topic<${identifier}Events>;`] : []),
        ...methods,
        "}",
        "",
        `export const ${identifier} = /* @__PURE__ */ javaClass<${identifier}Statics>({ ` +
          `className: ${JSON.stringify(type.name)}, descriptors: {${isOverloadPinned ? table.join(", ") : ""}}${topic ? `, topic: ${JSON.stringify(topic)}` : ""} });`
      ]
    : [];
  return {
    code,
    hasValue
  };
}

/**
 * The module of one covered class: an interface for its instances (each method a call that answers a promise), and,
 * when it has statics, a constructor or a listener topic, an object of the same name that makes those calls. An
 * interface extends the typed classes it extends, unless they disagree on a member, and then it holds all their members.
 *
 * @param options - The class, the classes that have typings here and the ones the package has, how modules import each
 * other, the model's enums, the build, the class's topic, and whether its statics name their overloads.
 * @returns The text of the module, and whether it also exports a value (else it is types only).
 */
export function renderClassFile({
  covered,
  all,
  external,
  style,
  enums,
  build,
  topic,
  isOverloadPinned = true
}: {
  covered: CoveredClass;
  all: ReadonlyMap<string, CoveredClass>;
  external: ReadonlyMap<string, CoveredClass>;
  style: ImportStyle;
  enums: ReadonlySet<string>;
  build: Model["build"];
  topic: TopicSpec | undefined;
  isOverloadPinned?: boolean;
}) {
  const { type, identifier } = covered;
  const imports: Imports = new Map();
  const context = createContext({
    all,
    external,
    enums,
    identifier,
    imports
  });
  const probe = createContext({
    all,
    external,
    enums,
    identifier,
    imports: undefined
  });
  const supers = superClosure({
    covered,
    all
  });
  const own = instanceTexts({
    covered,
    context
  });
  const inherited = supers.map(parent =>
    instanceTexts({
      covered: parent,
      context: probe
    })
  );
  const isFlattened = supers.length > 0 && isConflicting([own, ...inherited]);
  const bodies = isFlattened
    ? mergeTexts([
        own,
        ...supers.map(parent =>
          instanceTexts({
            covered: parent,
            context
          })
        )
      ])
    : own;
  const direct = isFlattened
    ? []
    : type.superTypes.flatMap(name => {
        const own = all.get(name);
        const target = own ?? external.get(name);
        if (target) {
          imports.set(target.identifier, {
            path: target.path,
            isExternal: own === undefined
          });
        }

        return target ? [target.identifier] : [];
      });
  const events = topic
    ? mergeTexts([
        eventTexts({
          covered,
          context
        }),
        ...supers.map(parent =>
          eventTexts({
            covered: parent,
            context
          })
        )
      ])
    : undefined;
  const { code, hasValue } = renderStatics({
    covered,
    context,
    topic,
    isOverloadPinned
  });
  const text = [
    `// Generated by \`bun run gen:bridge\` from the metadata model of ${build}. Do not edit.`,
    "",
    `import type { JavaObject${topic ? ", Topic" : ""} } from "${style.typesModule}";`,
    ...(hasValue ? [`import { javaClass } from "${style.javaClassModule}";`] : []),
    ...[...imports]
      .toSorted(([left], [right]) => left.localeCompare(right, "en"))
      .map(
        ([name, { path: target, isExternal }]) =>
          `import type { ${name} } from "${style.specifierOf({
            from: covered.path,
            to: target,
            isExternal
          })}";`
      ),
    "",
    `/** \`${type.name}\` */`,
    `export interface ${identifier} extends ${["JavaObject", ...direct].join(", ")} {`,
    ...lines(bodies),
    "}",
    ...(events
      ? [
          "",
          `/** What a listener of \`${type.name}\` may implement. */`,
          `export interface ${identifier}Events {`,
          ...lines(events),
          "}"
        ]
      : []),
    ...code,
    ""
  ].join("\n");
  return {
    text,
    hasValue
  };
}

/** The model types that are enums, which cross as constant names. */
export function enumNames(model: Model) {
  return new Set(model.types.filter(type => type.kind === "enum").map(type => type.name));
}
