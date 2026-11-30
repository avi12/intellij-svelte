import { resolvePoint } from "#src/extensions/plan/point.js";
import type { ResolvedPoint } from "#src/extensions/plan/point.js";
import { ADAPTERS } from "#src/extensions/shape/adapters.js";
import { shapeOf } from "#src/extensions/shape/shape.js";
import { shapeType, tsType } from "#src/extensions/shape/ts-types.js";
import { baseConstructorArguments } from "#src/extensions/surface/constructor-shape.js";
import { exposeMembers } from "#src/extensions/surface/exposed.js";
import type { SurfaceMember } from "#src/extensions/surface/surface.js";
import { buildSurface } from "#src/extensions/surface/surface.js";
import { AttributeType } from "#src/metadata/model.js";
import type { BeanAttribute, Model } from "#src/metadata/model.js";

// `generated/extension-points.ts`: for every point an extension can be written
// for, the methods its base type has, typed from the metadata model, so
// `defineExtension("<point>", { ... })` is checked and completes.

const INDENT = "  ";

function identifier(name: string) {
  return name.replaceAll(/[^A-Za-z0-9]/gu, "_");
}

function attributeType(attribute: BeanAttribute) {
  const { type, enumValues } = attribute;
  if (type === AttributeType.BOOLEAN) {
    return "boolean";
  }

  const isNumber = type === AttributeType.INT || type === AttributeType.NUMBER;
  if (isNumber) {
    return "number";
  }

  const isEnumeration = type === AttributeType.ENUM && enumValues !== undefined;
  return isEnumeration ? enumValues.map(value => JSON.stringify(value)).join(" | ") : "string";
}

function memberType({ member, model }: { member: SurfaceMember; model: Model }) {
  const answer = shapeOf({
    type: member.result,
    isNullable: member.isResultNullable,
    model
  });
  if ("reason" in answer) {
    return undefined;
  }

  const parameters = member.parameters.map((type, index) => {
    const text = tsType({
      type,
      model
    });
    return `${member.parameterNames[index]}: ${member.nullableParameters[index] === true ? `${text} | null` : text}`;
  });
  const result = shapeType(answer.shape);
  const method = `(${parameters.join(", ")}) => MaybePromise<${result}>`;
  const isConstantAble = parameters.length === 0 && answer.shape.kind !== "void";
  return isConstantAble ? `${result} | (${method})` : method;
}

function renderMembers({ point, model }: { point: ResolvedPoint; model: Model }) {
  const surface = buildSurface({
    model,
    baseType: point.baseType
  });
  const base = baseConstructorArguments(surface);
  if ("reason" in base) {
    return undefined;
  }

  const adapter = ADAPTERS[point.baseType];
  const required: string[] = [];
  const optional: string[] = [];
  for (const member of exposeMembers({
    surface,
    adapter
  }).members.values()) {
    const type = memberType({
      member,
      model
    });
    if (type !== undefined) {
      (member.isAbstract ? required : optional).push(
        `${INDENT}readonly ${member.name}${member.isAbstract ? "" : "?"}: ${type};`
      );
    } else if (member.isAbstract) {
      return undefined;
    }
  }

  for (const method of adapter?.methods ?? []) {
    (method.isRequired ? required : optional).push(
      `${INDENT}${method.name}${method.isRequired ? "" : "?"}(${method.parameters}): MaybePromise<${method.result}>;`
    );
  }

  return {
    required,
    optional
  };
}

function attributesType(point: ResolvedPoint) {
  const lines = point.attributes.map(
    attribute =>
      `readonly ${/^[A-Za-z_]\w*$/u.test(attribute.name) ? attribute.name : JSON.stringify(attribute.name)}${attribute.isRequired ? "" : "?"}: ${attributeType(attribute)}`
  );
  return lines.length === 0 ? "Record<never, never>" : `{ ${lines.join("; ")} }`;
}

/**
 * The text of `generated/extension-points.ts`.
 *
 * @param model - The metadata model of an IDE build.
 * @returns The file; a point is left out when an extension cannot be written for it (internal, not a class, a method
 *   it must implement that cannot cross), and the header counts them.
 */
export function renderExtensionTypings(model: Model) {
  const interfaces = new Map<string, string>();
  const entries: string[] = [];
  let leftOut = 0;
  for (const candidate of model.extensionPoints.toSorted((first, second) => (first.name < second.name ? -1 : 1))) {
    const point = tryResolve({
      model,
      name: candidate.name
    });
    const members =
      point === undefined || !candidate.isDynamic
        ? undefined
        : tryMembers({
            point,
            model
          });
    if (point === undefined || members === undefined) {
      leftOut += 1;
      continue;
    }

    const key = identifier(point.baseType);
    interfaces.set(
      key,
      [
        declare({
          name: `Required_${key}`,
          lines: members.required
        }),
        declare({
          name: `Optional_${key}`,
          lines: members.optional
        })
      ].join("\n")
    );
    entries.push(
      `${INDENT}${JSON.stringify(point.name)}: ExtensionPoint<Required_${key}, Optional_${key}, ${attributesType(point)}>;`
    );
  }

  return [
    `// Generated from the metadata model of ${model.build}. Do not edit: run \`bun run gen:extensions\`.`,
    `// ${entries.length} extension points an extension can be written for; ${leftOut} left out (see the catalog in API.md).`,
    'import type { EnumValue, ExtensionPoint, Handle, MaybePromise, TaggedMap } from "../types.ts";',
    "",
    ...[...interfaces.values()].flatMap(text => [text, ""]),
    "/** Every extension point `defineExtension` accepts, with the methods and attributes an extension of it has. */",
    "export interface ExtensionPoints {",
    ...entries,
    "}",
    ""
  ].join("\n");
}

function declare({ name, lines }: { name: string; lines: readonly string[] }) {
  return lines.length === 0
    ? `type ${name} = Record<never, never>;`
    : [`interface ${name} {`, ...lines, "}"].join("\n");
}

function tryResolve({ model, name }: { model: Model; name: string }) {
  try {
    return resolvePoint({
      model,
      name
    });
  } catch {
    return undefined;
  }
}

function tryMembers({ point, model }: { point: ResolvedPoint; model: Model }) {
  try {
    return renderMembers({
      point,
      model
    });
  } catch {
    return undefined;
  }
}
