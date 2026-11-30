// A development run splits the descriptor in two: what the IDE must read from the jar as it starts (the plugin's
// identity, its themes, extensions of points that are not dynamic, the dev opener), and what the host registers
// itself from DEV_CONTRIBUTIONS_FILE, each with its own disposable, so that adding, removing or changing it applies to
// the running IDE without a reload (`host/.../dev/DevContributions.kt`).

import type { ExtensionPoint, ListenerTopic } from "#src/metadata/model.js";
import { DEV_OPTIONAL_DESCRIPTOR, DEV_SURFACE_OPENER_CLASS } from "#src/pipeline/host/host-contract.js";

import { resourcesNamed } from "./dev-resources.ts";

/** What a contribution the host registers itself is. */
export const ContributionKind = {
  EXTENSION: "extension",
  /** An `<action>` or a `<group>` of `<actions>`. */
  ACTION: "action",
  APPLICATION_LISTENER: "applicationListener",
  PROJECT_LISTENER: "projectListener",
  /** An `<extensionPoint>` the plugin declares itself. */
  EXTENSION_POINT: "extensionPoint"
} as const;

/** One of `ContributionKind`'s values. */
type ContributionKind = (typeof ContributionKind)[keyof typeof ContributionKind];

/** One element of the descriptor, as the host of a development run reads it. */
interface Contribution {
  readonly kind: ContributionKind;
  /** The element's text, exactly as the descriptor has it. */
  readonly xml: string;
  /** Registered by the IDE from the jar as it starts; the host registers it only when it changes later. */
  readonly isStatic: boolean;
  /** For an extension: the qualified point, where it lives, and the bean it is read into (none for an interface). */
  readonly point?: string;
  readonly area?: ExtensionPoint["area"] | undefined;
  readonly beanClass?: string | undefined;
  /** Whether the IDE lets the point change while it runs; one that does not may be read only at start. */
  readonly isDynamic?: boolean | undefined;
  /** From the descriptor of an optional dependency: skipped, not an error, when that plugin is not there. */
  readonly isOptional?: boolean | undefined;
  /** The resource files the element names, which the host reads from disk as it registers it. */
  readonly resources?: readonly string[];
  /** For an extension of one of the plugin's own points: that point, so an edit of it registers the extension again. */
  readonly pointStamp?: string;
  /** Changes with the content of those files, so an edit of one registers the contribution again. */
  readonly resourceStamp?: string;
  /** For a listener: the class and field of the `Topic` it subscribes to. */
  readonly topicClass?: string | undefined;
  readonly topicField?: string | undefined;
}

/** What the IDE says about the points and topics a descriptor names. */
interface DescriptorFacts {
  pointOf: (name: string) => ExtensionPoint | undefined;
  /** The plugin's resource files, each with a digest of its content. */
  resources?: ReadonlyMap<string, string>;
  /** The plugin's own message bundle (`messages.Toy`), which an element that gives a key and names no bundle reads. */
  pluginBundle?: string | undefined;
  /** The topic of a listener interface, by the interface's qualified name. */
  topicOf: (listenerInterface: string) => ListenerTopic | undefined;
}

/** Points the IDE reads before the first window opens: a theme must be known when the look and feel is restored. */
const STARTUP_POINTS: ReadonlySet<string> = new Set(["com.intellij.themeProvider", "com.intellij.bundledColorScheme"]);
const CONTAINER_KINDS: ReadonlyMap<string, ContributionKind> = new Map([
  // First, so a point is there before the extensions of it are registered
  ["extensionPoints", ContributionKind.EXTENSION_POINT],
  ["extensions", ContributionKind.EXTENSION],
  ["actions", ContributionKind.ACTION],
  ["applicationListeners", ContributionKind.APPLICATION_LISTENER],
  ["projectListeners", ContributionKind.PROJECT_LISTENER]
]);
// `element` escapes every `<` of text and attribute values, so each raw `<` opens a tag.
const TAG = /<(?<closing>\/?)(?<name>[A-Za-z_][\w.:-]*)(?<attributes>(?:[^>"]|"[^"]*")*?)(?<selfClosing>\/?)>/gu;
const ATTRIBUTE = /(?<key>[\w.:-]+)="(?<value>[^"]*)"/gu;
const DEPENDS = /<depends\b[^>]*>(?<id>[^<]*)<\/depends>/gu;
/** The platform itself, which every plugin sees, and the prefix of content modules, which `<depends>` cannot name. */
const PLATFORM_PLUGIN = "com.intellij";
const CONTENT_MODULE_PREFIX = "intellij.";

interface Span {
  readonly name: string;
  readonly attributes: ReadonlyMap<string, string>;
  /** Offsets of the whole element, and of its body between the open and close tags. */
  readonly start: number;
  readonly end: number;
  readonly bodyStart: number;
  readonly bodyEnd: number;
}

function attributesOf(text: string) {
  return new Map([...text.matchAll(ATTRIBUTE)].map(({ groups }) => [groups?.["key"] ?? "", groups?.["value"] ?? ""]));
}

/** The elements directly inside `text` between `from` and `to`. */
function childrenOf({ text, from, to }: { text: string; from: number; to: number }) {
  const children: Span[] = [];
  let depth = 0;
  let open:
    | {
        name: string;
        attributes: string;
        start: number;
        bodyStart: number;
      }
    | undefined;
  for (const match of text.slice(from, to).matchAll(TAG)) {
    const { closing = "", name = "", attributes = "", selfClosing = "" } = match.groups ?? {};
    const start = from + match.index;
    const end = start + match[0].length;
    const isTopLevel = depth === 0;
    if (selfClosing !== "" && isTopLevel) {
      children.push({
        name,
        attributes: attributesOf(attributes),
        start,
        end,
        bodyStart: end,
        bodyEnd: end
      });
      continue;
    }

    if (selfClosing !== "") {
      continue;
    }

    if (closing === "") {
      if (isTopLevel) {
        open = {
          name,
          attributes,
          start,
          bodyStart: end
        };
      }

      depth += 1;
      continue;
    }

    depth -= 1;

    if (depth === 0 && open !== undefined) {
      children.push({
        ...open,
        attributes: attributesOf(open.attributes),
        end,
        bodyEnd: start
      });
    }
  }

  return children;
}

/** The span widened to the whole lines it sits on, so cutting it leaves no blank line behind. */
function linesOf({ text, span }: { text: string; span: Span }) {
  const lineStart = text.lastIndexOf("\n", span.start - 1) + 1;
  const newline = text.indexOf("\n", span.end);
  return text.slice(lineStart, newline === -1 ? text.length : newline + 1);
}

function isStaticExtension({ point, xml }: { point: ExtensionPoint | undefined; xml: string }) {
  return (
    point === undefined || !point.isDynamic || STARTUP_POINTS.has(point.name) || xml.includes(DEV_SURFACE_OPENER_CLASS)
  );
}

/** An attribute that names a message by its key (`key`, `groupKey`), and one that names the bundle it is in. */
const KEY_ATTRIBUTE = /^(?:key|w+Key)$/u;
const BUNDLE_ATTRIBUTE = /^(?:bundle|w+Bundle)$/u;

/** Whether an element reads a message of the plugin's own bundle: it gives a key, and names no bundle to read it from. */
function isReadingPluginBundle(item: Span) {
  const names = [...item.attributes.keys()];
  return names.some(name => KEY_ATTRIBUTE.test(name)) && !names.some(name => BUNDLE_ATTRIBUTE.test(name));
}

/** What an extension's attributes name among the resources, and a stamp of their content. */
function resourcesOf({
  item,
  facts: { resources = new Map(), pluginBundle }
}: {
  item: Span;
  facts: Pick<DescriptorFacts, "resources" | "pluginBundle">;
}) {
  const hasOwnMessage = pluginBundle !== undefined && isReadingPluginBundle(item);
  const bundle = hasOwnMessage ? [pluginBundle] : [];
  const named = resourcesNamed({
    values: [...item.attributes.values(), ...bundle],
    resources: resources.keys()
  });
  return named.length === 0
    ? {}
    : {
        resources: named,
        resourceStamp: named.map(resource => resources.get(resource)).join(" ")
      };
}

/** The `area` of a point that lives in each project, as a descriptor writes it and as the host reads it. */
const DESCRIPTOR_PROJECT_AREA = "IDEA_PROJECT";
const HOST_PROJECT_AREA: ExtensionPoint["area"] = "project";
const PLUGIN_ID = /<id>(?<id>[^<]*)<\/id>/u;
const OWN_POINT = /<extensionPoint\b(?:[^>"]|"[^"]*")*>/gu;

/** A point the plugin declares: its element, and what registering an extension of it needs. */
interface OwnPoint {
  readonly xml: string;
  readonly area: ExtensionPoint["area"] | undefined;
  readonly beanClass: string | undefined;
}

/** The points the descriptor declares itself, by qualified name: what the IDE's model cannot say about them. */
function ownPoints(pluginXml: string) {
  const id = PLUGIN_ID.exec(pluginXml)?.groups?.["id"] ?? "";
  return new Map<string, OwnPoint>(
    [...pluginXml.matchAll(OWN_POINT)].map(([xml]) => {
      const attributes = attributesOf(xml);
      const isOfProject = attributes.get("area") === DESCRIPTOR_PROJECT_AREA;
      return [
        `${id}.${attributes.get("name") ?? ""}`,
        {
          xml,
          area: isOfProject ? HOST_PROJECT_AREA : undefined,
          beanClass: attributes.get("beanClass")
        }
      ];
    })
  );
}

/** One element of a container, with what the host needs to register it; what it cannot register stays static. */
function contributionOf({
  kind,
  namespace,
  item,
  xml,
  facts,
  own
}: {
  kind: ContributionKind;
  namespace: string | undefined;
  item: Span;
  xml: string;
  facts: DescriptorFacts;
  own: ReturnType<typeof ownPoints>;
}) {
  if (kind === ContributionKind.EXTENSION_POINT) {
    const isOfProject = item.attributes.get("area") === DESCRIPTOR_PROJECT_AREA;
    return {
      kind,
      xml,
      isStatic: false,
      area: isOfProject ? HOST_PROJECT_AREA : undefined
    };
  }

  if (kind === ContributionKind.EXTENSION) {
    const name = namespace === undefined ? item.name : `${namespace}.${item.name}`;
    const declared = own.get(name);
    if (declared !== undefined) {
      return {
        ...resourcesOf({
          item,
          facts
        }),
        kind,
        xml,
        isStatic: false,
        point: name,
        area: declared.area,
        beanClass: declared.beanClass,
        pointStamp: declared.xml
      };
    }

    const point = facts.pointOf(name);
    const isStatic = isStaticExtension({
      point,
      xml
    });
    // A static one is the jar's, which holds the resources as they were at start
    const read = isStatic
      ? {}
      : resourcesOf({
          item,
          facts
        });
    return {
      ...read,
      kind,
      xml,
      isStatic,
      point: name,
      area: point?.area,
      beanClass: point?.beanClass,
      isDynamic: point?.isDynamic
    };
  }

  if (kind === ContributionKind.ACTION) {
    return {
      kind,
      xml,
      isStatic: false
    };
  }

  const topic = facts.topicOf(item.attributes.get("topic") ?? "");
  return {
    kind,
    xml,
    isStatic: topic?.topicClass === undefined || topic.topicField === undefined,
    topicClass: topic?.topicClass,
    topicField: topic?.topicField
  };
}

/**
 * Splits a plugin's descriptor for a development run: the descriptor the jar keeps, and every contribution the host
 * registers itself so that an edit of it applies live.
 *
 * @param options - The full descriptor, as a build writes it, and what the IDE says about its points and topics.
 * @returns The jar's descriptor and the contributions, static ones included.
 * @example
 *   const { pluginXml, contributions } = splitForDevelopment({ pluginXml: full, facts: factsOf(model) });
 *   writeFileSync(descriptorFile, pluginXml);
 *   writeFileSync(contributionsFile, JSON.stringify({ contributions }));
 */
export function splitForDevelopment({
  pluginXml,
  facts,
  isOptional = false
}: {
  pluginXml: string;
  facts: DescriptorFacts;
  /** The descriptor is an optional dependency's (`config-file`): its contributions are skipped when that plugin is not there. */
  isOptional?: boolean;
}) {
  const [root] = childrenOf({
    text: pluginXml,
    from: 0,
    to: pluginXml.length
  });
  if (root === undefined) {
    return {
      pluginXml,
      contributions: []
    };
  }

  const own = ownPoints(pluginXml);
  const contributions: Contribution[] = [];
  const kept: string[] = [];
  for (const child of childrenOf({
    text: pluginXml,
    from: root.bodyStart,
    to: root.bodyEnd
  })) {
    const kind = CONTAINER_KINDS.get(child.name);
    if (kind === undefined) {
      kept.push(
        linesOf({
          text: pluginXml,
          span: child
        })
      );
      continue;
    }

    const namespace = child.attributes.get("defaultExtensionNs");
    const staticLines: string[] = [];
    for (const item of childrenOf({
      text: pluginXml,
      from: child.bodyStart,
      to: child.bodyEnd
    })) {
      const contribution = contributionOf({
        kind,
        namespace,
        item,
        xml: pluginXml.slice(item.start, item.end),
        facts,
        own
      });
      contributions.push(
        isOptional
          ? {
              ...contribution,
              isOptional
            }
          : contribution
      );

      if (contribution.isStatic) {
        staticLines.push(
          linesOf({
            text: pluginXml,
            span: item
          })
        );
      }
    }

    if (staticLines.length > 0) {
      const open = linesOf({
        text: pluginXml,
        span: {
          ...child,
          end: child.bodyStart
        }
      });
      const close = linesOf({
        text: pluginXml,
        span: {
          ...child,
          start: child.bodyEnd
        }
      });
      kept.push(`${open}${staticLines.join("")}${close}`);
    }
  }

  // The points are registered before any extension, wherever the descriptor declares them
  contributions.sort(
    (left, right) =>
      Number(right.kind === ContributionKind.EXTENSION_POINT) - Number(left.kind === ContributionKind.EXTENSION_POINT)
  );

  const head = pluginXml.slice(0, root.bodyStart);
  const tail = pluginXml.slice(root.bodyEnd);
  return {
    pluginXml: `${head}\n${kept.join("")}${tail.trimStart()}`,
    contributions
  };
}

/**
 * Adds an optional dependency on each plugin the descriptor does not depend on yet, all through one empty
 * descriptor: a development run then sees their classes from the start, so a dependency added while the IDE runs
 * needs no new link between class loaders.
 *
 * @param options - The jar's descriptor and the plugins (from the IDE's metadata, which names the plugin of each point).
 * @returns The descriptor with the optional dependencies after its own.
 * @example
 *   const pluginXml = withOptionalDependencies({ pluginXml: split.pluginXml, plugins: ["JavaScript", "com.intellij.css"] });
 */
export function withOptionalDependencies({ pluginXml, plugins }: { pluginXml: string; plugins: readonly string[] }) {
  const declared = new Set([...pluginXml.matchAll(DEPENDS)].map(({ groups }) => groups?.["id"]?.trim() ?? ""));
  const added = [...new Set(plugins)]
    .filter(id => id !== PLATFORM_PLUGIN && !id.startsWith(CONTENT_MODULE_PREFIX) && !declared.has(id))
    .toSorted()
    .map(
      id => `  <depends optional="true" config-file="${DEV_OPTIONAL_DESCRIPTOR}">${id}</depends>
`
    );
  const close = pluginXml.lastIndexOf("</idea-plugin>");
  return close === -1 ? pluginXml : `${pluginXml.slice(0, close)}${added.join("")}${pluginXml.slice(close)}`;
}
