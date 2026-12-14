// The plugin descriptor's build steps, which the toolchain addon runs (`tooling/crates/toolchain/src/descriptor`): the
// descriptors of other plugins' points, and a development run's split into what the jar keeps and what the host
// registers itself.

import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { extensionModel } from "#src/metadata/model-source.js";
import { type ExtensionPoint, type ListenerTopic, PLATFORM_PLUGIN } from "#src/metadata/model.js";
import {
  COVERAGE_MODULE,
  DEV_CONTRIBUTIONS_FILE,
  DEV_SURFACE_OPENER_CLASS,
  JCEF_MODULE,
  OPTIONAL_DESCRIPTOR,
  SEARCH_EVERYWHERE_MODULES,
  TERMINAL_PLUGIN,
  TEST_RUNNER_MODULE,
  USER_CLASSPATH_FILE,
  VCS_MODULE
} from "#src/pipeline/host/host-contract.js";
import type { PointExtension } from "#src/pipeline/kinds/definition.js";
import { runStep, toolchain } from "#src/toolchain/addon.js";

/** What a contribution the host of a development run registers itself is. */
export const ContributionKind = {
  EXTENSION: "extension",
  /** An `<action>` or a `<group>` of `<actions>`. */
  ACTION: "action",
  APPLICATION_LISTENER: "applicationListener",
  PROJECT_LISTENER: "projectListener",
  /** An `<extensionPoint>` the plugin declares itself. */
  EXTENSION_POINT: "extensionPoint"
} as const;

/** The names the host and the build agree on, which the addon is given. */
const CONTRACT = {
  optionalDescriptor: OPTIONAL_DESCRIPTOR,
  // What a development run always depends on optionally, as an entrypoint may need it from one edit to the next
  optionalModules: [VCS_MODULE, JCEF_MODULE, TEST_RUNNER_MODULE, COVERAGE_MODULE, TERMINAL_PLUGIN],
  // The content modules the host's own classes extend: a class of the host swapped in later is defined only into a
  // loader that sees them from the start
  contentModules: SEARCH_EVERYWHERE_MODULES,
  platformPlugin: PLATFORM_PLUGIN,
  surfaceOpenerClass: DEV_SURFACE_OPENER_CLASS,
  userClassPathFile: USER_CLASSPATH_FILE
};

const contributionSchema = z.strictObject({
  resources: z.array(z.string()).optional(),
  resourceStamp: z.string().optional(),
  kind: z.enum(ContributionKind),
  xml: z.string(),
  isStatic: z.boolean(),
  point: z.string().optional(),
  area: z.string().optional(),
  beanClass: z.string().optional(),
  pointStamp: z.string().optional(),
  isDynamic: z.boolean().optional(),
  topicClass: z.string().optional(),
  topicField: z.string().optional(),
  isOptional: z.boolean().optional(),
  userStamp: z.string().optional()
});
const splitSchema = z.strictObject({
  pluginXml: z.string(),
  contributions: z.array(contributionSchema)
});
const namesSchema = z.strictObject({
  points: z.array(z.string()),
  topics: z.array(z.string())
});
const pointDescriptorSchema = z.strictObject({
  /** The bundled plugin whose registrations the descriptor holds. */
  plugin: z.string(),
  /** Where it goes in the host project. */
  to: z.string(),
  text: z.string()
});
const pointPlanSchema = z.strictObject({
  lines: z.array(z.string()),
  descriptors: z.array(pointDescriptorSchema)
});
const plannedFileSchema = z.union([
  z.strictObject({
    to: z.string(),
    text: z.string()
  }),
  z.strictObject({
    from: z.string(),
    to: z.string()
  })
]);
const developmentSchema = z.strictObject({
  pluginXml: z.string(),
  declaredFiles: z.array(plannedFileSchema),
  contributionsText: z.string()
});
const rootSchema = z
  .strictObject({
    name: z.string(),
    children: z.array(
      z.strictObject({
        name: z.string(),
        xml: z.string()
      })
    )
  })
  .nullable();

/** The descriptor one bundled plugin's registrations live in. */
export type PointDescriptor = z.infer<typeof pointDescriptorSchema>;

/** What the IDE says about the points and topics a descriptor names. */
export interface DescriptorFacts {
  pointOf: (name: string) => ExtensionPoint | undefined;
  /** The topic of a listener interface, by the interface's qualified name. */
  topicOf: (listenerInterface: string) => ListenerTopic | undefined;
  /** The plugin's resource files, each with a digest of its content. */
  resources?: ReadonlyMap<string, string>;
  /** The plugin's own message bundle (`messages.Toy`), which an element that gives a key and names no bundle reads. */
  pluginBundle?: string | undefined;
}

/** What a development run needs to know about the plugin's own Java code. */
export interface UserCode {
  /** The elements of `java/plugin.xml`. */
  readonly elements: readonly string[];
  readonly pluginId: string;
  readonly hostDirectory: string;
  /** The ids of `declarative.depends`. */
  readonly dependencies: readonly string[];
}

function found<Value>({ names, of }: { names: readonly string[]; of: (name: string) => Value | undefined }) {
  return Object.fromEntries(
    names.flatMap(name => {
      const value = of(name);
      return value === undefined ? [] : [[name, value] as const];
    })
  );
}

/**
 * Splits a plugin's descriptor for a development run: the descriptor the jar keeps, and every contribution the host
 * registers itself so that an edit of it applies live.
 *
 * @param options - The full descriptor, as a build writes it, and what the IDE says about its points and topics.
 * @returns The jar's descriptor and the contributions, static ones included.
 * @example
 *   const { pluginXml, contributions } = splitForDevelopment({ pluginXml: full, facts });
 */
export function splitForDevelopment({ pluginXml, facts }: { pluginXml: string; facts: DescriptorFacts }) {
  const names = runStep({
    step: toolchain().descriptorNames,
    input: {
      pluginXml
    },
    schema: namesSchema
  });
  return runStep({
    step: toolchain().splitForDevelopment,
    input: {
      pluginXml,
      facts: {
        points: found({
          names: names.points,
          of: facts.pointOf
        }),
        topics: found({
          names: names.topics,
          of: facts.topicOf
        }),
        resources: Object.fromEntries(facts.resources ?? []),
        pluginBundle: facts.pluginBundle
      },
      contract: CONTRACT
    },
    schema: splitSchema
  });
}

/**
 * Sorts extensions into what `plugin.xml` holds itself (the platform's, and a plugin's that is already required) and
 * one descriptor for each other bundled plugin.
 *
 * @param options - The extensions outside the platform's namespace, and the plugins the descriptor already requires.
 * @returns The lines for `plugin.xml` and the descriptors, in the order of the plugins' ids.
 * @example
 *   const { lines, descriptors } = planPointDescriptors({ extensions, required: ["JavaScript"] });
 */
export function planPointDescriptors({
  extensions,
  required
}: {
  extensions: readonly PointExtension[];
  required: readonly string[];
}) {
  return runStep({
    step: toolchain().planPointDescriptors,
    input: {
      extensions,
      required
    },
    schema: pointPlanSchema
  });
}

/**
 * Adds the optional dependency that names each descriptor.
 *
 * @param options - The text of `plugin.xml` and the descriptors it is to name.
 * @returns The text with one `<depends optional="true">` for each.
 * @example
 *   const pluginXml = withPointDependencies({ pluginXml: rendered, descriptors });
 */
export function withPointDependencies({
  pluginXml,
  descriptors
}: {
  pluginXml: string;
  descriptors: readonly PointDescriptor[];
}) {
  return runStep({
    step: toolchain().withPointDependencies,
    input: {
      pluginXml,
      descriptors
    },
    schema: z.string()
  });
}

/**
 * Adds an optional dependency on each plugin the descriptor does not depend on yet, all through one empty
 * descriptor, as the jar of a development run does.
 *
 * @param options - The jar's descriptor and the plugins.
 * @returns The descriptor with the optional dependencies after its own.
 * @example
 *   const pluginXml = withOptionalDependencies({ pluginXml: rendered, plugins: ["JavaScript"] });
 */
export function withOptionalDependencies({ pluginXml, plugins }: { pluginXml: string; plugins: readonly string[] }) {
  return runStep({
    step: toolchain().withOptionalDependencies,
    input: {
      pluginXml,
      plugins,
      contract: CONTRACT
    },
    schema: z.string()
  });
}

/**
 * The plugin's resources among the planned files, but for its descriptors.
 *
 * @param files - What the build copies and writes into the host project.
 * @returns A digest of each file's content, by its path inside the resources.
 * @example
 *   const resources = resourceDigests(declared.files);
 *   resources.has("liveTemplates/Toy.xml");
 */
export function resourceDigests(files: readonly PlannedFile[]) {
  const digests = runStep({
    step: toolchain().resourceDigests,
    input: {
      files
    },
    schema: z.record(z.string(), z.string())
  });
  return new Map(Object.entries(digests));
}

/**
 * The first element of a descriptor's text, and the elements directly inside it, each as it is written.
 *
 * @param text - The XML, comments and prolog left out.
 * @returns The element, or `null` when there is none.
 * @example
 *   descriptorRoot("<idea-plugin><actions/></idea-plugin>")?.children; // [{ name: "actions", xml: "<actions/>" }]
 */
export function descriptorRoot(text: string) {
  return runStep({
    step: toolchain().descriptorRoot,
    input: {
      text
    },
    schema: rootSchema
  });
}

/** The empty descriptor every optional dependency the build adds names. */
export function optionalDescriptorFile() {
  return {
    [`${HostPlace.RESOURCES}/META-INF/${OPTIONAL_DESCRIPTOR}`]: {
      content: "<idea-plugin/>\n"
    }
  };
}

/**
 * A development run's descriptors: the parts the jar keeps, and the contributions the host registers itself, so an
 * edit of one applies to the running IDE.
 *
 * @param options - The descriptor a build writes, the files `declarative` adds (an optional dependency's among them),
 *   the resources the entrypoints write, other plugins' descriptors, the Java code and `declarative.resourceBundle`.
 * @returns The jar's descriptor, the declared files with theirs split the same way, and the files of the run.
 * @example
 *   const { pluginXml, files } = await developmentDescriptor({ pluginXml, declaredFiles, entrypointFiles: [],
 *     pointDescriptors: [], pluginBundle: undefined });
 */
export async function developmentDescriptor(options: {
  pluginXml: string;
  declaredFiles: readonly PlannedFile[];
  entrypointFiles: readonly PlannedFile[];
  pointDescriptors: readonly PointDescriptor[];
  userCode?: UserCode;
  pluginBundle: string | undefined;
}) {
  const { extensionPoints, listenerTopics } = await extensionModel();
  const { pluginXml, declaredFiles, contributionsText } = runStep({
    step: toolchain().developmentDescriptor,
    input: {
      ...options,
      points: extensionPoints.map(({ name, area, isDynamic, declaringPlugin, beanClass }) => ({
        name,
        area,
        isDynamic,
        declaringPlugin,
        beanClass
      })),
      topics: listenerTopics,
      contract: CONTRACT
    },
    schema: developmentSchema
  });
  return {
    pluginXml,
    declaredFiles,
    files: {
      [`${HostPlace.RESOURCES}/${DEV_CONTRIBUTIONS_FILE}`]: {
        content: contributionsText
      },
      ...optionalDescriptorFile()
    }
  };
}
