// A development run splits the descriptor in two: what the IDE must read from the jar as it starts (the plugin's
// identity, its themes, extensions of points that are not dynamic, the dev opener), and what the host registers
// itself from DEV_CONTRIBUTIONS_FILE, each with its own disposable, so that adding, removing or changing it applies to
// the running IDE without a reload (`host/.../dev/contributions/DevContributions.kt`).

import { PLATFORM_PLUGIN } from "#src/metadata/model.js";
import { childrenOf, linesOf } from "#src/pipeline/descriptor/descriptor-spans.js";
import { JCEF_MODULE, OPTIONAL_DESCRIPTOR, TEST_RUNNER_MODULE, VCS_MODULE } from "#src/pipeline/host/host-contract.js";

import { ContributionKind, contributionOf, ownPoints } from "./dev-contributions.ts";
import type { Contribution, DescriptorFacts } from "./dev-contributions.ts";

const CONTAINER_KINDS: ReadonlyMap<string, ContributionKind> = new Map([
  // First, so a point is there before the extensions of it are registered
  ["extensionPoints", ContributionKind.EXTENSION_POINT],
  ["extensions", ContributionKind.EXTENSION],
  ["actions", ContributionKind.ACTION],
  ["applicationListeners", ContributionKind.APPLICATION_LISTENER],
  ["projectListeners", ContributionKind.PROJECT_LISTENER]
]);

function registrationRank({ kind, point }: Contribution) {
  if (kind === ContributionKind.EXTENSION_POINT) {
    return 0;
  }

  return point === "com.intellij.bundledColorScheme" ? 1 : 2;
}

/** A development run is never sold: leaving the element out keeps an edit of it from changing the jar's descriptor. */
const PRODUCT_DESCRIPTOR_LINE = /^[ \t]*<product-descriptor\b[^>]*\/>\r?\n/gmu;
const DEPENDS = /<depends\b[^>]*>(?<id>[^<]*)<\/depends>/gu;
/** The platform itself, which every plugin sees. */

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

  // The points are registered before any extension, wherever the descriptor declares them, and a colour scheme
  // before the theme that names it: the IDE switches to a theme as it appears, and looks its scheme up at once
  contributions.sort((left, right) => registrationRank(left) - registrationRank(right));

  const head = pluginXml.slice(0, root.bodyStart);
  const tail = pluginXml.slice(root.bodyEnd);
  return {
    pluginXml: `${head}\n${kept.join("")}${tail.trimStart()}`,
    contributions
  };
}

/**
 * The plugins a descriptor depends on, the platform itself aside.
 *
 * @param pluginXml - The descriptor.
 * @returns Their ids.
 * @example
 *   const links = dependenciesOf("<idea-plugin><depends>JavaScript</depends></idea-plugin>");
 */
export function dependenciesOf(pluginXml: string) {
  const declared = [...pluginXml.matchAll(DEPENDS)].map(({ groups }) => groups?.["id"]?.trim() ?? "");
  return [...new Set(declared)].filter(id => id !== PLATFORM_PLUGIN);
}

/** What a development run always depends on optionally, as an entrypoint may need it from one edit to the next. */
const ALWAYS_OPTIONAL = [VCS_MODULE, JCEF_MODULE, TEST_RUNNER_MODULE];
/** A dependency line the build wrote: a plain one, or an optional one on the empty descriptor, never the config's. */
const OWN_DEPENDS_LINE = new RegExp(
  `^[ \\t]*<depends(?: optional="true" config-file="${OPTIONAL_DESCRIPTOR}")?>([^<]*)</depends>\\r?\\n`,
  "gmu"
);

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
  const alwaysOptional = new Set<string>(ALWAYS_OPTIONAL);
  const own = pluginXml
    .replace(PRODUCT_DESCRIPTOR_LINE, "")
    .replace(OWN_DEPENDS_LINE, (line, id: string) => (alwaysOptional.has(id.trim()) ? "" : line));
  const declared = new Set(dependenciesOf(own));
  const added = [...new Set([...plugins, ...ALWAYS_OPTIONAL])]
    .filter(id => id !== PLATFORM_PLUGIN && !declared.has(id))
    .toSorted()
    .map(
      id => `  <depends optional="true" config-file="${OPTIONAL_DESCRIPTOR}">${id}</depends>
`
    );
  const close = own.lastIndexOf("</idea-plugin>");
  return close === -1 ? own : `${own.slice(0, close)}${added.join("")}${own.slice(close)}`;
}

const IDENTITY_TAG = /<(?<tag>name|version)>(?<text>[^<]*)<\/\k<tag>>/gu;
const XML_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'"
};

/**
 * Reads the plugin's name and version from its descriptor, so a development run can show an edit of either in the
 * running IDE (`host/.../dev/internal/InternalIdentity.kt`).
 *
 * @param pluginXml - The descriptor, as a build writes it.
 * @returns The name and version it declares; one it leaves out is absent.
 * @example
 *   identityOf("<idea-plugin><name>Tidy</name><version>1.2</version></idea-plugin>"); // { name: "Tidy", version: "1.2" }
 */
export function identityOf(pluginXml: string) {
  const identity: {
    name?: string;
    version?: string;
  } = {};
  for (const { groups } of pluginXml.matchAll(IDENTITY_TAG)) {
    const { tag, text } = groups ?? {};
    const isIdentity = tag === "name" || tag === "version";
    if (!isIdentity) {
      continue;
    }

    identity[tag] ??= (text ?? "")
      .replaceAll(/&(?<entity>amp|lt|gt|quot|apos);/gu, (_, entity: string) => XML_ENTITIES[entity] ?? "")
      .trim();
  }
  return identity;
}
