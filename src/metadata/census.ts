import { PLATFORM_PLUGIN } from "#src/metadata/model.js";

import { ApiStatus, Area, AttributeType, PointKind } from "./model.ts";
import type { ExtensionPoint, Model } from "./model.ts";

const COLUMN_WIDTH = 10;
const LABEL_WIDTH = 34;

/**
 * Whether a point is a bean no extension passes a class to: everything it
 * needs is said in XML, so a plugin can register it with no code.
 */
export function isPureBean(point: ExtensionPoint) {
  return point.kind === PointKind.BEAN && point.attributes.every(attribute => attribute.type !== AttributeType.CLASS);
}

function isBeanWithClass(point: ExtensionPoint) {
  return point.kind === PointKind.BEAN && !isPureBean(point);
}

const ROWS: readonly (readonly [label: string, matches: (point: ExtensionPoint) => boolean])[] = [
  ["declared", () => true],
  ["pure bean (XML only)", isPureBean],
  ["bean carrying a class", isBeanWithClass],
  ["base type is an interface", point => point.kind === PointKind.INTERFACE],
  ["base type is an abstract class", point => point.kind === PointKind.ABSTRACT_CLASS],
  ["base type is a concrete class", point => point.kind === PointKind.CLASS],
  ["base type not in the IDE", point => point.kind === PointKind.UNKNOWN],
  ["dynamic", point => point.isDynamic],
  ["not dynamic (needs a restart)", point => !point.isDynamic],
  ["project or module level", point => point.area !== Area.APPLICATION],
  ["base type or bean is internal", point => point.apiStatus.includes(ApiStatus.INTERNAL)]
];

/**
 * Counts a model the way the research census did: extension points by what an
 * extension must be, split between the platform and the bundled plugins.
 *
 * @param model - The model.
 * @returns The counts, as rows of platform, plugins and total, and the totals beside them.
 */
export function countModel(model: Model) {
  const platform = model.extensionPoints.filter(point => point.declaringPlugin === PLATFORM_PLUGIN);
  const plugins = model.extensionPoints.filter(point => point.declaringPlugin !== PLATFORM_PLUGIN);
  return {
    build: model.build,
    rows: ROWS.map(([label, matches]) => ({
      label,
      platform: platform.filter(matches).length,
      plugins: plugins.filter(matches).length
    })),
    declaringPlugins: new Set(plugins.map(point => point.declaringPlugin)).size,
    registrations: model.extensionPoints.reduce((sum, point) => sum + point.uses, 0),
    topics: model.listenerTopics.length,
    registeredTopics: model.listenerTopics.filter(topic => topic.uses > 0).length,
    listenerRegistrations: model.listenerTopics.reduce((sum, topic) => sum + topic.uses, 0),
    types: model.types.length,
    members: model.types.reduce((sum, type) => sum + type.members.length, 0),
    depth: model.depth
  };
}

/**
 * The census as the CLI prints it.
 *
 * @param model - The model.
 * @returns The lines of the table.
 */
export function renderCensus(model: Model) {
  const counts = countModel(model);
  function cells(values: readonly (number | string)[]) {
    return values.map(value => String(value).padStart(COLUMN_WIDTH)).join("");
  }

  return [
    `${counts.build}`,
    `${"extension points".padEnd(LABEL_WIDTH)}${cells(["platform", "plugins", "total"])}`,
    ...counts.rows.map(
      ({ label, platform, plugins }) =>
        `${`  ${label}`.padEnd(LABEL_WIDTH)}${cells([platform, plugins, platform + plugins])}`
    ),
    `${counts.registrations} extensions registered by the IDE itself, from ${counts.declaringPlugins} plugins beside the platform`,
    `${counts.topics} listener topics, ${counts.registeredTopics} of them with listeners in descriptors (${counts.listenerRegistrations} registrations)`,
    `${counts.types} types with ${counts.members} members, ${counts.depth} step(s) out from the base types`
  ];
}
