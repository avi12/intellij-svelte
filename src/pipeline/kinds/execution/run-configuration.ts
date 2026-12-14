import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { COVERAGE_MODULE, hostClass, PACKAGE_NAME, TEST_RUNNER_MODULE } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { RUN_EDITOR_SURFACE_PREFIX } from "#src/protocol/areas/execution/run.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

import { runConfigurationSchema } from "./run-definition.ts";

/** The key of `intellij-svelte.properties` the host reads the run configuration types from. */
export const RUN_CONFIGURATIONS_PROPERTY = "runConfigurations";

const EXPORT_NAME = "runConfiguration";
const FEATURE = "runConfigurationsFeature";
const REPLACE = "replaceRunConfigurationInDevelopment";
const TYPE_BASE = "HostConfigurationType";
const PRODUCER_BASE = "HostRunProducer";
const BREAKPOINT_BASE = "HostBreakpointType";
const RUN_PACKAGE = hostClass("run");
const DEBUG_PACKAGE = hostClass("debug");

/** The one runner of the Debug button, declared when some type can be debugged. */
const DEBUG_RUNNER_CLASS = hostClass("debug.HostDebugRunner");

/** The one contributor of run icons, declared when some type has a `gutter`. */
const GUTTER_CLASS = hostClass("run.gutter.HostRunGutter");

/** The key of `intellij-svelte.properties` with the id the debug runner has, unique to the plugin. */
const DEBUG_RUNNER_PROPERTY = "debugRunnerId";

/** A run configuration type as plugin.xml declares it, the host reads it and the bundle runs it. */
interface PlannedRunConfiguration {
  /** The entrypoint's name: what the wire and the stored configurations call the type. */
  readonly type: string;
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: string | undefined;
  readonly iconFile: string | undefined;
  readonly filePatterns: readonly string[];
  readonly gutterFilePatterns: readonly string[];
  readonly hasEditor: boolean;
  /** Present when runs of the type show a test results tree. */
  readonly tests:
    | {
        readonly hasReporter: boolean;
        readonly canRerunFailed: boolean;
      }
    | undefined;
  /** The files a breakpoint can be set in; none for a type with no `debug`. */
  readonly debugFilePatterns: readonly string[];
  /** "Run with Coverage" is offered: the type has `coverage`. */
  readonly isCoverable: boolean;
  readonly runnerId: string;
  readonly file: string;
}

/** The host's classes that feed the IDE's Coverage tool window from a run's LCOV report. */
const COVERAGE_EXTENSIONS = [
  ["coverageEngine", hostClass("coverage.HostCoverageEngine")],
  ["coverageRunner", hostClass("coverage.HostCoverageRunner")],
  ["programRunner", hostClass("coverage.HostCoverageProgramRunner")]
] as const;

function typeClass(type: string) {
  return `${pascalCase(type)}RunConfigurationType`;
}

function producerClass(type: string) {
  return `${pascalCase(type)}RunConfigurationProducer`;
}

function breakpointClass(type: string) {
  return `${pascalCase(type)}BreakpointType`;
}

// A plugin.xml entry cannot tell a shared class which type it is, so each gets a subclass that only says so.
function subclass({ name, base, type }: { name: string; base: string; type: string }) {
  return kotlinFile({
    name,
    imports: [`${base === BREAKPOINT_BASE ? DEBUG_PACKAGE : RUN_PACKAGE}.${base}`],
    declaration: [
      `/** A run configuration of the plugin, generated from its \`.run\` entrypoint; do not edit. */`,
      `class ${name} : ${base}(${kotlinString(type)})`
    ]
  });
}

/** Whether any run type of the plugin has `coverage`, which the host's coverage classes and module serve. */
function isAnyCoverable(planned: readonly { readonly isCoverable: boolean }[]) {
  return planned.some(({ isCoverable }) => isCoverable);
}

/** `<name>.run.ts`: a type of run configuration, with its options, editor, producer and what Run starts. */
export const runConfigurationKind = {
  kind: "runConfiguration",
  pattern: /^(?<name>[\w-]+)\.run$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: runConfigurationSchema,
  async plan({ entrypoint: { name: type, file }, config, readOptions }) {
    const {
      name = type,
      description = name,
      icon,
      editor,
      producer,
      debug,
      gutter,
      tests,
      coverage
    } = await readOptions();
    return {
      type,
      id: `${config.manifest.id}.run.${type}`,
      name,
      description,
      ...planIcon({
        icon,
        name: type,
        file
      }),
      filePatterns: producer?.filePatterns ?? [],
      gutterFilePatterns: gutter?.filePatterns ?? [],
      hasEditor: editor !== undefined,
      tests: tests && {
        hasReporter: tests.reporter !== undefined,
        canRerunFailed: tests.rerunFailed !== undefined
      },
      debugFilePatterns: debug?.filePatterns ?? [],
      isCoverable: coverage !== undefined,
      runnerId: `${config.manifest.id}.debugRunner`,
      file
    };
  },
  // The host's coverage classes compile only into a plugin that has `coverage` (`host/src/coverage`)
  bundledPlugins: planned => (isAnyCoverable(planned) ? [COVERAGE_MODULE] : []),
  pluginXml: planned => ({
    dependencies: [
      ...(planned.some(({ tests }) => tests !== undefined) ? [TEST_RUNNER_MODULE] : []),
      ...(isAnyCoverable(planned) ? [COVERAGE_MODULE] : [])
    ],
    extensions: [
      ...(isAnyCoverable(planned)
        ? COVERAGE_EXTENSIONS.flatMap(([name, implementation]) =>
            element({
              name,
              attributes: {
                implementation
              }
            })
          )
        : []),
      ...planned
        .filter(({ debugFilePatterns }) => debugFilePatterns.length > 0)
        .slice(0, 1)
        .flatMap(() =>
          element({
            name: "programRunner",
            attributes: {
              implementation: DEBUG_RUNNER_CLASS
            }
          })
        ),
      ...(planned.some(({ gutterFilePatterns }) => gutterFilePatterns.length > 0)
        ? element({
            name: "runLineMarkerContributor",
            attributes: {
              language: "",
              implementationClass: GUTTER_CLASS
            }
          })
        : []),
      ...planned.flatMap(({ type, filePatterns, debugFilePatterns }) => [
        ...(debugFilePatterns.length === 0
          ? []
          : element({
              name: "xdebugger.breakpointType",
              attributes: {
                implementation: generatedClass(breakpointClass(type))
              }
            })),
        ...element({
          name: "configurationType",
          attributes: {
            implementation: generatedClass(typeClass(type))
          }
        }),
        ...(filePatterns.length === 0
          ? []
          : element({
              name: "runConfigurationProducer",
              attributes: {
                implementation: generatedClass(producerClass(type))
              }
            }))
      ])
    ]
  }),
  entryModule: planned =>
    planned.length === 0
      ? {}
      : {
          imports: [
            `import { ${REPLACE}, ${FEATURE} } from "${PACKAGE_NAME}";`,
            ...planned.map(
              (one, i) =>
                `import { ${exportOf({
                  planned: one,
                  fallback: EXPORT_NAME
                })} as run${i} } from ${moduleSpecifier(one.file)};`
            )
          ],
          features: [`${FEATURE}({ ${planned.map(({ type }, i) => `${JSON.stringify(type)}: run${i}`).join(", ")} })`],
          hotUpdates: planned.map(
            one =>
              `import.meta.hot?.accept(${moduleSpecifier(one.file)}, module => ${REPLACE}({ type: ${JSON.stringify(one.type)}, definition: module?.${exportOf(
                {
                  planned: one,
                  fallback: EXPORT_NAME
                }
              )} }));`
          )
        },
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[RUN_CONFIGURATIONS_PROPERTY] = JSON.stringify(
        planned.map(
          ({
            type,
            hasEditor,
            debugFilePatterns,
            gutterFilePatterns,
            isCoverable,
            file: _file,
            runnerId: _runnerId,
            iconFile: _iconFile,
            ...shown
          }) => ({
            type,
            ...shown,
            editorSurface: hasEditor ? `${RUN_EDITOR_SURFACE_PREFIX}${type}` : undefined,
            debugFilePatterns: debugFilePatterns.length === 0 ? undefined : debugFilePatterns,
            gutterFilePatterns: gutterFilePatterns.length === 0 ? undefined : gutterFilePatterns,
            isCoverable: isCoverable || undefined
          })
        )
      );
      const debuggable = planned.find(({ debugFilePatterns }) => debugFilePatterns.length > 0);
      if (debuggable) {
        properties[DEBUG_RUNNER_PROPERTY] = debuggable.runnerId;
      }
    }

    return properties;
  },
  hostFiles(planned) {
    const files: Record<string, HostFile> = {};
    for (const { type, filePatterns, debugFilePatterns, icon, iconFile, file } of planned) {
      const classes = [
        subclass({
          name: typeClass(type),
          base: TYPE_BASE,
          type
        }),
        ...(filePatterns.length === 0
          ? []
          : [
              subclass({
                name: producerClass(type),
                base: PRODUCER_BASE,
                type
              })
            ]),
        ...(debugFilePatterns.length === 0
          ? []
          : [
              subclass({
                name: breakpointClass(type),
                base: BREAKPOINT_BASE,
                type
              })
            ])
      ];
      for (const { path, text } of classes) {
        files[`${HostPlace.KOTLIN}/${path}`] = { content: text };
      }

      Object.assign(
        files,
        iconHostFiles({
          icon,
          iconFile,
          file
        })
      );
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof runConfigurationSchema, PlannedRunConfiguration>;
