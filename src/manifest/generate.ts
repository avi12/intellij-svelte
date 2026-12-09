import { isPureBean } from "#src/metadata/census.js";
import { PLATFORM_PLUGIN } from "#src/metadata/model.js";
import { ApiStatus, AttributeType, AttributeVia } from "#src/metadata/model.js";
import type { BeanAttribute, ExtensionPoint, Model } from "#src/metadata/model.js";

import { beanEnums, renderBeanEnums } from "./generate-enums.ts";
import type { BeanEnum } from "./generate-enums.ts";

// Writes src/manifest/generated/extension-points.ts from a metadata model:
// one zod schema per extension point whose extensions are XML alone. The
// types of `declarative.extensions`, their documentation in the editor and
// the build's validation all come from that one file; the enums its
// attributes take are in src/manifest/generated/enums.ts beside it.

const LINE_WIDTH = 120;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/u;
// How the platform names an attribute that holds a class (the convention DevKit's own inspections go by).
const CLASS_ATTRIBUTE = /^(?:implementation|className|serviceInterface|serviceImplementation)$|Class$/u;
const SCHEMAS: Readonly<Record<AttributeType, string>> = {
  [AttributeType.STRING]: "z.string()",
  [AttributeType.BOOLEAN]: "z.boolean()",
  [AttributeType.INT]: "z.int()",
  [AttributeType.NUMBER]: "z.number()",
  [AttributeType.ENUM]: "z.string()",
  [AttributeType.CLASS]: "z.string()",
  // An attribute a converter reads is still one string in XML.
  [AttributeType.OTHER]: "z.string()"
};

/** Whether an extension can say this in XML as one value: an attribute, or a tag holding text. */
function isTypable(attribute: BeanAttribute) {
  return (
    attribute.via === AttributeVia.ATTRIBUTE ||
    (attribute.via === AttributeVia.TAG && attribute.type !== AttributeType.OTHER)
  );
}

/**
 * Whether a point nothing in the IDE proves to take a class still asks for
 * one, going by the names the platform gives such attributes: a required one,
 * or any on a point no extension in the IDE shows the use of.
 */
function isClassTakingByName(point: ExtensionPoint) {
  return point.attributes.some(
    attribute => CLASS_ATTRIBUTE.test(attribute.name) && (attribute.isRequired || point.uses === 0)
  );
}

/**
 * The extension points the typed manifest covers: beans no extension gives a
 * class to, whose bean class is not `@ApiStatus.Internal`.
 *
 * @param model - The model.
 * @returns The points, by name.
 */
export function selectBeanPoints(model: Model) {
  return model.extensionPoints
    .filter(point => isPureBean(point) && !point.apiStatus.includes(ApiStatus.INTERNAL) && !isClassTakingByName(point))
    .toSorted((left, right) => left.name.localeCompare(right.name, "en"));
}

function renderKey(name: string) {
  return IDENTIFIER.test(name) ? name : JSON.stringify(name);
}

function describeAttribute(attribute: BeanAttribute) {
  const place = attribute.via === AttributeVia.TAG ? `The text of a \`<${attribute.name}>\` child tag` : undefined;
  const convertedType = attribute.type === AttributeType.OTHER ? attribute.javaType : undefined;
  const converted = convertedType === undefined ? undefined : `Read into a \`${convertedType}\``;
  const parts = [attribute.isRequired ? "Required" : undefined, place, converted].filter(part => part !== undefined);
  return parts.length === 0 ? [] : [`/** ${parts.join(". ")}. */`];
}

function renderAttribute({
  attribute,
  enums,
  indent
}: {
  attribute: BeanAttribute;
  enums: ReadonlyMap<string, BeanEnum>;
  indent: string;
}) {
  const enumName = attribute.javaType === undefined ? undefined : enums.get(attribute.javaType)?.name;
  const schema = enumName === undefined ? SCHEMAS[attribute.type] : `z.enum(${enumName})`;
  const entry = `${renderKey(attribute.name)}: ${schema}${attribute.isRequired ? "" : ".optional()"}`;
  return [...describeAttribute(attribute), entry].map(line => `${indent}${line}`).join("\n");
}

function describePoint(point: ExtensionPoint) {
  const untyped = point.attributes.filter(attribute => !isTypable(attribute)).map(attribute => attribute.name);
  const status = point.apiStatus.filter(word => word !== ApiStatus.INTERNAL);
  return [
    `Bean \`${point.beanClass ?? ""}\``,
    `The IDE itself registers ${point.uses}`,
    ...(point.onlyIn === undefined ? [] : [`Only in ${point.onlyIn} builds`]),
    ...(point.declaringPlugin === PLATFORM_PLUGIN
      ? []
      : [`Declared by the plugin \`${point.declaringPlugin}\`, which the plugin must depend on`]),
    ...(point.isDynamic ? [] : ["Not dynamic: a plugin that registers it loads only after a restart"]),
    ...(status.length === 0 ? [] : [`Marked ${status.join(", ")}`]),
    ...(untyped.length === 0 ? [] : [`Not typed here, being collections or nested beans: ${untyped.join(", ")}`])
  ];
}

function renderPoint({ point, enums }: { point: ExtensionPoint; enums: ReadonlyMap<string, BeanEnum> }) {
  const attributes = point.attributes
    .filter(isTypable)
    .toSorted(
      (left, right) => Number(right.isRequired) - Number(left.isRequired) || left.name.localeCompare(right.name, "en")
    );
  const entries = attributes.map(attribute =>
    renderAttribute({
      attribute,
      enums,
      indent: "      "
    })
  );
  return [
    "  /**",
    ...describePoint(point).map(line => `   * ${line}`),
    "   */",
    `  ${JSON.stringify(point.name)}: pointSchema({`,
    `    point: ${JSON.stringify(point.name)},`,
    ...(entries.length === 0 ? ["    attributes: {}"] : ["    attributes: {", entries.join(",\n"), "    }"]),
    "  })"
  ];
}

function renderEnumImport(names: readonly string[]) {
  if (names.length === 0) {
    return [];
  }

  const from = 'from "#src/manifest/generated/enums.js";';
  const sorted = names.toSorted((left, right) => left.localeCompare(right, "en"));
  const inline = `import { ${sorted.join(", ")} } ${from}`;
  return inline.length <= LINE_WIDTH
    ? [inline]
    : ["import {", sorted.map(name => `  ${name}`).join(",\n"), `} ${from}`];
}

function renderTags(points: readonly ExtensionPoint[]) {
  const entries = points.flatMap(point => {
    const tags = point.attributes
      .filter(attribute => attribute.via === AttributeVia.TAG && isTypable(attribute))
      .map(attribute => JSON.stringify(attribute.name));
    return tags.length === 0 ? [] : [`  ${JSON.stringify(point.name)}: [${tags.join(", ")}]`];
  });
  return entries.length === 0 ? "{}" : `{\n${entries.join(",\n")}\n}`;
}

/**
 * The text of `src/manifest/generated/extension-points.ts` for a model.
 *
 * @param model - The model of the IDE build the package targets.
 * @returns The module's source, the same for the same model.
 */
export function renderGeneratedManifest(model: Model) {
  const points = selectBeanPoints(model);
  const enums = beanEnums({
    points,
    isTypable
  });
  return [
    `// Generated by \`bun run gen:manifest\` from the metadata model of ${model.build}. Do not edit.`,
    'import { z } from "zod";',
    "",
    ...renderEnumImport([...enums.values()].map(({ name }) => name)),
    'import { pointSchema } from "#src/manifest/point-schema.js";',
    "",
    "/** The IDE build the extension points below were read from. */",
    `export const MODEL_BUILD = ${JSON.stringify(model.build)};`,
    "",
    "/** The extensions of every extension point that needs no class, by the point's qualified name. */",
    "export const BEAN_POINT_SHAPE = {",
    points
      .map(point =>
        renderPoint({
          point,
          enums
        }).join("\n")
      )
      .join(",\n"),
    "};",
    "",
    "/** The attributes of each point that are written as child tags, not XML attributes. */",
    `export const BEAN_POINT_TAGS: Readonly<Record<string, readonly string[]>> = ${renderTags(points)};`,
    ""
  ].join("\n");
}

/**
 * The text of `src/manifest/generated/enums.ts` for a model: the enums the attributes of the typed points take.
 *
 * @param model - The model of the IDE build the package targets.
 * @returns The module's source, the same for the same model.
 */
export function renderGeneratedEnums(model: Model) {
  return renderBeanEnums({
    build: model.build,
    enums: beanEnums({
      points: selectBeanPoints(model),
      isTypable
    })
  });
}
