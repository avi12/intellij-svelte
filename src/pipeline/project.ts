import { existsSync } from "node:fs";
import path from "node:path";

import { writeProjectBridgeTypes } from "#src/bridge/generate/project-types.js";
import { buildUserCode } from "#src/java/build.js";
import type { JavaConfig } from "#src/java/config.js";
import { readDescriptorElements, resolveJava } from "#src/java/convention.js";
import { pluginDependencies } from "#src/java/plugin-dependencies.js";
import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { planDeclared } from "#src/manifest/plan.js";
import { copyAddons, warnOfMissingTargets } from "#src/native-addon/building/build.js";
import { Addon } from "#src/native-addon/platform.js";
import {
  developmentDescriptor,
  optionalDescriptorFile,
  planPointDescriptors,
  withPointDependencies
} from "#src/toolchain/descriptor/descriptor.js";
import { renderPluginXml, splitMode } from "#src/toolchain/descriptor/plugin-xml.js";
import { developmentProperties, writeHostProject } from "#src/toolchain/host-project.js";
import { applyI18n, readI18n, withPrelude } from "#src/toolchain/i18n/i18n.js";

import { bundlerResolve, pluginAliases } from "./bundle/aliases.ts";
import { bundlePlugin } from "./bundle/bundle.ts";
import { writeDevelopmentEntry } from "./bundle/development-entry.ts";
import { renderDevelopmentEntryModule, renderEntryModule } from "./bundle/entry-module.ts";
import { copyProjectFiles } from "./bundle/project-files.ts";
import { renderProjectGate } from "./checks/project-gate.ts";
import { compiledPlugins, isDevicesAddonNeeded, isGpuAddonNeeded, requiredPlugins } from "./checks/requirements.ts";
import { discoverEntrypoints } from "./discover.ts";
import {
  BUNDLE_DIRECTORY,
  DEV_ATTACH_FILE,
  HostProperty,
  OPEN_SURFACE_PROPERTY,
  OPTIONAL_DESCRIPTOR,
  stickyNotificationGroupId
} from "./host/host-contract.ts";
import { CONFIG_FILE } from "./host/host-contract.ts";
import type { HostFile } from "./kinds/definition.ts";
import { planBuild } from "./plan.ts";
import { runPrebuild } from "./prebuild.ts";
import { HOST_FOLDER, loadConfig, pluginVersion } from "./project-config.ts";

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

/** What tells the host where its development run is, in an IDE that was not started for it. */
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
 *   (`splitForDevelopment`).
 * @returns Where the host project is, the surface a development run opens, and the plugin's name and version for Gradle.
 */
export async function prepareProject({
  root,
  isMinified,
  isDevelopment,
  isPrebuilt = true
}: {
  root: string;
  isMinified: boolean;
  isDevelopment: boolean;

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

  const java = resolveJava({
    root,
    java: config.java
  });
  const depends = config.declarative?.depends ?? [];
  const plugins = pluginDependencies(depends);
  // Before the entrypoints are read: they import the typings this writes
  await buildUserCode({
    root,
    outDir: config.outDir,
    hostDirectory: path.resolve(root, config.outDir, HOST_FOLDER),
    java,
    plugins,
    isDevelopment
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
    const addons = [
      Addon.RUNTIME,
      ...(isDevicesAddonNeeded(moduleIds) ? [Addon.DEVICES] : []),
      ...(isGpuAddonNeeded(moduleIds) ? [Addon.GPU] : [])
    ];
    for (const addon of addons) {
      warnOfMissingTargets({
        addon,
        copied: copyAddons({
          outDir,
          addon
        })
      });
    }
  }

  const declared = planDeclared({
    config,
    root,
    plan
  });
  const userElements = readDescriptorElements({
    root,
    java
  });
  const required = requiredPlugins(moduleIds).filter(id => !depends.some(({ plugin }) => plugin === id));
  const points = planPointDescriptors({
    extensions: plan.flatMap(kind => kind.pluginXml.pointExtensions ?? []),
    required: [...required, ...depends.filter(({ isOptional }) => isOptional !== true).map(({ plugin }) => plugin)]
  });
  const renderedXml = renderPluginXml({
    manifest,
    version,
    plan,
    required,
    declared: {
      ...declared,
      // A development run registers the elements of `java/plugin.xml` itself, from the classes it reloads
      lines: [...declared.lines, ...points.lines, ...(isDevelopment ? [] : userElements)]
    }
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
        pointDescriptors: points.descriptors,
        userCode: {
          elements: userElements,
          pluginId: manifest.id,
          hostDirectory,
          dependencies: depends.map(({ plugin }) => plugin)
        },
        pluginBundle: config.i18n?.bundle ?? config.declarative?.resourceBundle
      })
    : {
        pluginXml: withPointDependencies({
          pluginXml,
          descriptors: points.descriptors
        }),
        declaredFiles: [
          ...declaredFiles,
          ...points.descriptors.map(({ to, text }) => ({
            to,
            text
          }))
        ],
        // Only a descriptor with an optional dependency of the build's own names the file
        files: pluginXml.includes(OPTIONAL_DESCRIPTOR) ? optionalDescriptorFile() : {}
      };
  const productCode = config.declarative?.productDescriptor?.code;
  // After the development split: the modules need their points declared in the jar's own descriptor
  const split = config.splitMode
    ? splitMode({
        pluginId: manifest.id,
        pluginXml: descriptor.pluginXml
      })
    : undefined;
  writeHostProject({
    hostDirectory,
    pluginId: manifest.id,
    declared: {
      ...declared,
      files: descriptor.declaredFiles,
      bundledPlugins: [
        ...new Set([
          ...declared.bundledPlugins,
          ...plan.flatMap(kind => kind.bundledPlugins),
          ...compiledPlugins(moduleIds)
        ])
      ],
      pluginDependencies: plugins
    },
    pluginXml: split?.pluginXml ?? descriptor.pluginXml,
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
      split?.properties,
      ...plan.map(kind => kind.hostProperties)
    ),
    root,
    files: Object.assign(
      {},
      descriptor.files,
      isDevelopment ? attachFiles(hostDirectory) : {},
      split?.files,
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
      moduleFormat: config.moduleFormat,
      manifest: {
        id: manifest.id,
        name: manifest.name,
        version,
        description: manifest.description,
        vendor: manifest.vendor.name
      }
    });
  }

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
        java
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
