import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";
import type { BuildProject } from "#src/protocol/areas/project/build-system.js";
import { templatePathSchema } from "#src/protocol/areas/project/templates.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

type Resolve = (context: { projectPath: string }) => MaybePromise<BuildProject>;

const buildSystemSchema = z.strictObject({
  /** The name the IDE shows, like "Make". */
  name: z.string().min(1),
  /** The file that marks a folder as a project of this build system, like "Makefile". */
  projectFile: templatePathSchema.refine(file => !file.includes("/"), 'projectFile is a file name, like "Makefile"'),
  /** Reads the project: runs when the IDE imports or reloads it, off the UI thread. */
  resolve: z.custom<Resolve>(
    value => typeof value === "function",
    "resolve is a function that returns the project: resolve({ projectPath }) { return { name, modules } }"
  )
});

/** The options of a build system entrypoint as it writes them. */
export type BuildSystemOptions = z.input<typeof buildSystemSchema>;

const PACKAGE = "buildsystem";

/** The key of `intellij-svelte.properties` the host reads the build systems from. */
export const BUILD_SYSTEM_PROPERTY = "buildsystem";
const EXPORT_NAME = "buildSystem";

interface PlannedBuildSystem {
  readonly name: string;
  readonly file: string;
  readonly title: string;
  readonly projectFile: string;
  /** The IDE's id of the system, unique among plugins. */
  readonly systemId: string;
  readonly className: string;
}

const HOST_CLASSES = {
  MANAGER: "HostBuildSystemManager",
  RESOLVER: "HostBuildResolver",
  UNLINKED: "HostUnlinkedBuildAware",
  SETTINGS: "HostBuildSettings",
  LOCAL_SETTINGS: "HostBuildLocalSettings"
} as const;

// The IDE tells build systems apart by class: its settings are services, and it makes the resolver by reflection
function buildSystemClasses({ name, systemId, className }: PlannedBuildSystem) {
  const system = `${kotlinString(name)}, ${kotlinString(systemId)}`;
  return kotlinFile({
    name: className,
    imports: [
      ...Object.values(HOST_CLASSES).map(base => hostClass(`${PACKAGE}.${base}`)),
      "com.intellij.openapi.components.Service",
      "com.intellij.openapi.components.State",
      "com.intellij.openapi.components.Storage",
      "com.intellij.openapi.components.StoragePathMacros",
      "com.intellij.openapi.components.service",
      "com.intellij.openapi.project.Project"
    ],
    declaration: [
      "/** A build system of the plugin, generated from its `.buildsystem` entrypoint; do not edit. */",
      `class ${className} : ${HOST_CLASSES.MANAGER}(${system}) {`,
      `  override fun settingsOf(project: Project) = project.service<${className}Settings>()`,
      "",
      `  override fun localSettingsOf(project: Project) = project.service<${className}LocalSettings>()`,
      "",
      `  override fun getProjectResolverClass() = ${className}Resolver::class.java`,
      "}",
      "",
      `class ${className}Resolver : ${HOST_CLASSES.RESOLVER}(${system})`,
      "",
      `class ${className}Unlinked : ${HOST_CLASSES.UNLINKED}(${system}) {`,
      `  override fun settingsOf(project: Project) = project.service<${className}Settings>()`,
      "}",
      "",
      "@Service(Service.Level.PROJECT)",
      `@State(name = ${kotlinString(`${systemId}.settings`)}, storages = [Storage(${kotlinString(`${systemId}.xml`)})])`,
      `class ${className}Settings(`,
      "  project: Project",
      `) : ${HOST_CLASSES.SETTINGS}(project, ${kotlinString(systemId)})`,
      "",
      "@Service(Service.Level.PROJECT)",
      "@State(",
      `  name = ${kotlinString(`${systemId}.localSettings`)},`,
      "  storages = [Storage(StoragePathMacros.CACHE_FILE)]",
      ")",
      `class ${className}LocalSettings(`,
      "  project: Project",
      `) : ${HOST_CLASSES.LOCAL_SETTINGS}(project, ${kotlinString(name)}, ${kotlinString(systemId)})`
    ]
  });
}

function contributionsOf({ title, systemId, className }: PlannedBuildSystem) {
  return [
    // Without it the IDE would run the import in a process of its own, which has no link to the app
    element({
      name: "registryKey",
      attributes: {
        key: `${systemId}.system.in.process`,
        description: `Imports ${title} projects inside the IDE`,
        defaultValue: "true"
      }
    }),
    element({
      name: "externalSystemManager",
      attributes: {
        implementation: generatedClass(className)
      }
    }),
    element({
      name: "externalSystemUnlinkedProjectAware",
      attributes: {
        implementation: generatedClass(`${className}Unlinked`)
      }
    })
  ].flat();
}

/**
 * `<name>.buildsystem.ts`: an external build system the IDE imports projects of, like it imports Gradle's
 * (`externalSystemManager`).
 */
export const buildSystemKind = {
  kind: "buildsystem",
  pattern: /^(?<name>[\w-]+)\.buildsystem$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: buildSystemSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { name: title, projectFile } = await readOptions();
    return {
      name,
      file,
      title,
      projectFile,
      systemId: `${config.manifest.id}.${name}`,
      className: `${pascalCase(name)}BuildSystem`
    };
  },
  pluginXml: planned => (planned.length === 0 ? {} : { extensions: planned.flatMap(contributionsOf) }),
  entryModule: planned =>
    providerEntryModule({
      planned: planned.map(system => ({
        ...system,
        filePatterns: []
      })),
      exportName: EXPORT_NAME,
      feature: "buildSystemFeature"
    }),
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[BUILD_SYSTEM_PROPERTY] = JSON.stringify(
        planned.map(({ name, title, projectFile }) => ({
          provider: name,
          name: title,
          projectFile
        }))
      );
    }

    return properties;
  },
  hostFiles: planned =>
    Object.fromEntries(
      planned.map(system => {
        const { path, text } = buildSystemClasses(system);
        return [`${HostPlace.KOTLIN}/${path}`, { content: text }] as const;
      })
    )
} satisfies EntrypointKindDefinition<typeof buildSystemSchema, PlannedBuildSystem>;
