import { existsSync } from "node:fs";
import path from "node:path";

import { writeProjectBridgeTypes } from "#src/bridge/generate/project-types.js";
import { buildUserCode } from "#src/java/build.js";
import type { JavaConfig } from "#src/java/config.js";
import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { planDeclared, writeDeclared } from "#src/manifest/plan.js";
import { extensionModel } from "#src/metadata/model-source.js";
import { copyAddons } from "#src/native-addon/build.js";
import { Addon } from "#src/native-addon/platform.js";
import { applyI18n, readI18n, withPrelude } from "#src/toolchain/i18n.js";

import { bundlerResolve, pluginAliases } from "./bundle/aliases.ts";
import { bundlePlugin } from "./bundle/bundle.ts";
import { writeDevelopmentEntry } from "./bundle/development-entry.ts";
import { renderDevelopmentEntryModule, renderEntryModule } from "./bundle/entry-module.ts";
import { copyProjectFiles } from "./bundle/project-files.ts";
import { identityOf, splitForDevelopment, withOptionalDependencies } from "./descriptor/dev-descriptor.ts";
import { resourceDigests } from "./descriptor/dev-resources.ts";
import { renderPluginXml } from "./descriptor/plugin-xml.ts";
import { discoverEntrypoints } from "./discover.ts";
import { developmentProperties } from "./host/dev-properties.ts";
import {
  BUNDLE_DIRECTORY,
  DEV_ATTACH_FILE,
  DEV_CONTRIBUTIONS_FILE,
  HostProperty,
  OPEN_SURFACE_PROPERTY,
  OPTIONAL_DESCRIPTOR,
  stickyNotificationGroupId
} from "./host/host-contract.ts";
import { writeHostProject } from "./host/host-project.ts";
import type { HostFile } from "./kinds/definition.ts";
import { planBuild } from "./plan.ts";
import { runPrebuild } from "./prebuild.ts";
import { CONFIG_FILE, HOST_FOLDER, loadConfig, pluginVersion } from "./project-config.ts";
import { renderProjectGate } from "./project-gate.ts";
import { isDevicesAddonNeeded, isGpuAddonNeeded, requiredPlugins } from "./requirements.ts";

/** A descriptor an optional dependency names (`config-file`), which `declarative.depends` writes beside plugin.xml. */
function isOptionalDescriptor(file: PlannedFile): file is Extract<PlannedFile, { text: string }> {
  return "text" in file && file.to.startsWith(`${HostPlace.RESOURCES}/META-INF/`) && file.to.endsWith(".xml");
}

/**
 * A development run's descriptors: the parts the jar keeps, and the contributions the host registers itself, so an
 * edit of one applies to the running IDE; the jar also depends optionally on every plugin that declares a point, so a
 * dependency added while the IDE runs is already linked.
 *
 * @param options - The descriptor a build writes, and the files `declarative` adds (an optional dependency's among them).
 * @returns The jar's descriptor, the declared files with theirs split the same way, and the files of the run.
 */
async function developmentDescriptor({
  pluginXml,
  declaredFiles,
  entrypointFiles,
  pluginBundle
}: {
  pluginXml: string;
  declaredFiles: readonly PlannedFile[];
  /** The resources the entrypoints write (a theme's JSON), which an extension names like a declared one. */
  entrypointFiles: readonly PlannedFile[];
  /** `declarative.resourceBundle`. */
  pluginBundle: string | undefined;
}) {
  const model = await extensionModel();
  const points = new Map(model.extensionPoints.map(point => [point.name, point]));
  const topics = new Map(model.listenerTopics.map(topic => [topic.listenerInterface, topic]));
  const facts = {
    resources: resourceDigests([...declaredFiles, ...entrypointFiles]),
    pluginBundle,
    pointOf: (name: string) => points.get(name),
    topicOf: (listenerInterface: string) => topics.get(listenerInterface)
  };
  const main = splitForDevelopment({
    pluginXml,
    facts
  });
  const optional = declaredFiles.map(file =>
    isOptionalDescriptor(file)
      ? {
          file: {
            to: file.to,
            text: ""
          },
          split: splitForDevelopment({
            pluginXml: file.text,
            facts,
            isOptional: true
          })
        }
      : {
          file,
          split: undefined
        }
  );
  const contributions = [...main.contributions, ...optional.flatMap(({ split }) => split?.contributions ?? [])];
  return {
    pluginXml: withOptionalDependencies({
      pluginXml: main.pluginXml,
      plugins: model.extensionPoints.map(point => point.declaringPlugin)
    }),
    declaredFiles: optional.map(({ file, split }) =>
      split === undefined
        ? file
        : {
            ...file,
            text: split.pluginXml
          }
    ),
    files: {
      [`${HostPlace.RESOURCES}/${DEV_CONTRIBUTIONS_FILE}`]: {
        content: `${JSON.stringify(
          {
            identity: identityOf(pluginXml),
            contributions
          },
          undefined,
          2
        )}\n`
      },
      ...optionalDescriptorFile()
    }
  };
}

/** The empty descriptor every optional dependency the build adds names. */
function optionalDescriptorFile() {
  return {
    [`${HostPlace.RESOURCES}/META-INF/${OPTIONAL_DESCRIPTOR}`]: {
      content: "<idea-plugin/>\n"
    }
  };
}

/** A kind's host files as planned ones; a missing optional file is none. */
function plannedFilesOf({ hostFiles, root }: { hostFiles: Readonly<Record<string, HostFile>>; root: string }) {
  const planned: PlannedFile[] = [];
  for (const [to, file] of Object.entries(hostFiles)) {
    if ("content" in file) {
      planned.push({
        to,
        text: file.content
      });
      continue;
    }

    const from = path.resolve(root, file.copyFrom);
    if (existsSync(from)) {
      planned.push({
        to,
        from
      });
    }
  }

  return planned;
}

/** The folders of Java code outside the project, which `dev` has to watch by themselves. */
function outsideJavaFolders({ root, java }: { root: string; java: JavaConfig | undefined }) {
  const folders = [...(java?.jars ?? []).map(jar => path.dirname(jar)), ...(java?.sources ? [java.sources] : [])];
  return folders.filter(folder => path.relative(root, path.resolve(root, folder)).startsWith(".."));
}

/** What tells the host in an IDE already running where this development run is. */
function attachFiles(hostDirectory: string) {
  const properties = {
    ...developmentProperties(hostDirectory),
    // Marks the run as one of development (`DevSurfaceOpener.kt`)
    [OPEN_SURFACE_PROPERTY]: ""
  };
  // A properties file reads a backslash as an escape, and Java takes either separator
  const lines = Object.entries(properties).map(([name, value]) => `${name}=${value.replaceAll("\\", "/")}\n`);
  const file = `${HostPlace.RESOURCES}/${DEV_ATTACH_FILE}`;
  return {
    [file]: {
      content: lines.join("")
    }
  };
}

/**
 * Turns a project into a host project ready for Gradle: finds the
 * entrypoints, writes the descriptor they add up to, and bundles them.
 *
 * @param options - The project folder, whether the bundle is minified, whether the plugin runs from source through
 *   the development server instead of from a bundle, whose host registers the descriptor's contributions itself
 *   (`splitForDevelopment`), and whether that run installs into an IDE already running.
 * @returns Where the host project is, the surface a development run opens, and the plugin's name and version for Gradle.
 */
export async function prepareProject({
  root,
  isMinified,
  isDevelopment,
  isAttached = false,
  isPrebuilt = true
}: {
  root: string;
  isMinified: boolean;
  isDevelopment: boolean;
  isAttached?: boolean;

  /** Whether the config's `prebuild` runs; the watcher's own `prepare --dev` turns it off. */
  isPrebuilt?: boolean;
}) {
  const config = await loadConfig(root);
  if (isPrebuilt) {
    runPrebuild({
      command: config.prebuild,
      root
    });
  }

  const { manifest } = config;
  if (config.bridge !== undefined && config.bridge.classes.length > 0) {
    await writeProjectBridgeTypes({
      root,
      outDir: config.outDir,
      classes: config.bridge.classes
    });
  }

  // Before the entrypoints are read: they import the typings this writes
  await buildUserCode({
    root,
    outDir: config.outDir,
    hostDirectory: path.resolve(root, config.outDir, HOST_FOLDER),
    java: config.java
  });

  const version = pluginVersion({
    root,
    config
  });
  const i18nSource =
    config.i18n === undefined
      ? undefined
      : readI18n({
          root,
          config: config.i18n
        });
  const i18nPrelude = i18nSource?.prelude;
  const plan = await planBuild({
    root,
    entrypoints: discoverEntrypoints(path.resolve(root, config.entrypointsDir)),
    config
  });
  const hostDirectory = path.resolve(root, config.outDir, HOST_FOLDER);
  const outDir = path.join(hostDirectory, BUNDLE_DIRECTORY);
  // The bundle says which components the plugin really uses, and `plugin.xml` depends on what they need. A
  // development run only reads that, then runs from source.
  const moduleIds = await bundlePlugin({
    root,
    entrySource: withPrelude({
      prelude: i18nPrelude,
      source: renderEntryModule(plan)
    }),
    outDir,
    isMinified,
    isWritten: !isDevelopment,
    alias: pluginAliases(config)
  });
  if (!isDevelopment) {
    copyProjectFiles({
      root,
      outDir
    });
    copyAddons({ outDir });

    if (isDevicesAddonNeeded(moduleIds)) {
      copyAddons({
        outDir,
        addon: Addon.DEVICES
      });
    }

    if (isGpuAddonNeeded(moduleIds)) {
      copyAddons({
        outDir,
        addon: Addon.GPU
      });
    }
  }

  const declared = planDeclared({
    config,
    root
  });
  const renderedXml = renderPluginXml({
    manifest,
    version,
    plan,
    required: requiredPlugins(moduleIds).filter(
      id => !(config.declarative?.depends ?? []).some(({ plugin }) => plugin === id)
    ),
    declared
  });
  const i18n =
    config.i18n === undefined || i18nSource === undefined
      ? undefined
      : applyI18n({
          pluginXml: renderedXml,
          catalogs: i18nSource.catalogs,
          config: config.i18n
        });
  const pluginXml = i18n?.pluginXml ?? renderedXml;
  const declaredFiles = [...declared.files, ...(i18n?.files ?? [])];
  const descriptor = isDevelopment
    ? await developmentDescriptor({
        pluginXml,
        declaredFiles,
        entrypointFiles: plannedFilesOf({
          hostFiles: Object.assign({}, ...plan.map(kind => kind.hostFiles)),
          root
        }),
        pluginBundle: config.i18n?.bundle ?? config.declarative?.resourceBundle
      })
    : {
        pluginXml,
        declaredFiles,
        // Only a descriptor with an optional dependency of the build's own names the file
        files: pluginXml.includes(OPTIONAL_DESCRIPTOR) ? optionalDescriptorFile() : {}
      };
  const productCode = config.declarative?.productDescriptor?.code;
  writeHostProject({
    hostDirectory,
    pluginXml: descriptor.pluginXml,
    properties: Object.assign(
      {
        [HostProperty.NOTIFICATION_GROUP]: manifest.id,
        [HostProperty.STICKY_NOTIFICATION_GROUP]: stickyNotificationGroupId(manifest.id),
        ...(config.bridge?.allowInternal && {
          [HostProperty.BRIDGE_ALLOW_INTERNAL]: "true"
        })
      },
      config.activeWhen === undefined ? {} : { [HostProperty.ACTIVE_WHEN]: renderProjectGate(config.activeWhen) },
      productCode === undefined ? {} : { [HostProperty.PRODUCT_CODE]: productCode },
      ...plan.map(kind => kind.hostProperties)
    ),
    root,
    files: Object.assign(
      {},
      descriptor.files,
      isDevelopment && isAttached ? attachFiles(hostDirectory) : {},
      ...plan.map(kind => kind.hostFiles)
    )
  });

  if (isDevelopment) {
    writeDevelopmentEntry({
      root,
      entrySource: withPrelude({
        prelude: i18nPrelude,
        source: renderDevelopmentEntryModule(plan)
      }),
      entrypointsDirectory: path.resolve(root, config.entrypointsDir),
      outDir,
      ignoredFolders: [path.basename(path.resolve(root, config.outDir))],
      alias: pluginAliases(config),
      manifest: {
        id: manifest.id,
        name: manifest.name,
        version,
        description: manifest.description,
        vendor: manifest.vendor.name
      }
    });
  }

  writeDeclared({
    hostDirectory,
    declared: {
      ...declared,
      files: descriptor.declaredFiles,
      bundledPlugins: [...new Set([...declared.bundledPlugins, ...plan.flatMap(kind => kind.bundledPlugins)])]
    }
  });
  return {
    hostDirectory,
    outDir: config.outDir,
    sources: {
      root: path.resolve(root),
      configFile: path.resolve(root, CONFIG_FILE),
      entrypointsDirectory: path.resolve(root, config.entrypointsDir),
      alias: bundlerResolve({
        root,
        alias: pluginAliases(config)
      }).alias
    },
    watchFolders: [
      ...config.watch,
      ...(config.i18n === undefined ? [] : [config.i18n.dir]),
      ...outsideJavaFolders({
        root,
        java: config.java
      })
    ].map(folder => path.resolve(root, folder)),
    devOpenHint: plan.map(kind => kind.devOpenHint).find(hint => hint !== undefined),
    properties: {
      pluginName: manifest.id,
      pluginVersion: version,
      pluginSinceBuild: manifest.sinceBuild
    }
  };
}
