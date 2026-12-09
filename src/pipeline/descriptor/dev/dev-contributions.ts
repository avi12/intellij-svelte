// What the host of a development run registers itself: one element of the descriptor each, with what registering it
// needs (`host/.../dev/contributions/DevContributions.kt`).

import type { ExtensionPoint, ListenerTopic } from "#src/metadata/model.js";
import { attributesOf, type Span } from "#src/pipeline/descriptor/descriptor-spans.js";
import { DEV_SURFACE_OPENER_CLASS } from "#src/pipeline/host/host-contract.js";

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
export type ContributionKind = (typeof ContributionKind)[keyof typeof ContributionKind];

/** One element of the descriptor, as the host of a development run reads it. */
export interface Contribution {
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
  /**
   * Set for an element of `java/plugin.xml`: the host loads its classes from the plugin's own Java code, and registers
   * it again when that changes.
   */
  readonly userStamp?: string;
  /** For a listener: the class and field of the `Topic` it subscribes to. */
  readonly topicClass?: string | undefined;
  readonly topicField?: string | undefined;
}

/** What the IDE says about the points and topics a descriptor names. */
export interface DescriptorFacts {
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

function isStaticExtension({ point, xml }: { point: ExtensionPoint | undefined; xml: string }) {
  return (
    point === undefined || !point.isDynamic || STARTUP_POINTS.has(point.name) || xml.includes(DEV_SURFACE_OPENER_CLASS)
  );
}

/** An attribute that names a message by its key (`key`, `groupKey`), and one that names the bundle it is in. */
const KEY_ATTRIBUTE = /^(?:key|\w+Key)$/u;
const BUNDLE_ATTRIBUTE = /^(?:bundle|\w+Bundle)$/u;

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
export function ownPoints(pluginXml: string) {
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
export function contributionOf({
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
    // The jar keeps it: another plugin that extends it looks it up as it loads, before the host could register it.
    // One added or changed while the IDE runs is still the host's to register
    return {
      kind,
      xml,
      isStatic: true,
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
    // A static one of a point that cannot change is the jar's for good. One that can (a theme) is stamped like any
    // other, so an edit of its file withdraws the jar's registration and registers it again from disk
    const isFixed = isStatic && point?.isDynamic !== true;
    const read = isFixed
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
