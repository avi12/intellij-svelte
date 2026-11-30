import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { writeProjectBridgeTypes } from "#src/bridge/generate/project-types.js";
import { configSchema } from "#src/entrypoints/options.js";
import { extensionModel } from "#src/extensions/plan/model-source.js";
import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { planDeclared, writeDeclared } from "#src/manifest/plan.js";

import { pluginAliases } from "./bundle/aliases.ts";
import { bundlePlugin } from "./bundle/bundle.ts";
import { writeDevelopmentEntry } from "./bundle/development-entry.ts";
import { renderDevelopmentEntryModule, renderEntryModule } from "./bundle/entry-module.ts";
import { copyProjectFiles } from "./bundle/project-files.ts";
import { splitForDevelopment, withOptionalDependencies } from "./descriptor/dev-descriptor.ts";
import { resourceDigests } from "./descriptor/dev-resources.ts";
import { renderPluginXml } from "./descriptor/plugin-xml.ts";
import { discoverEntrypoints } from "./discover.ts";
import { developmentProperties } from "./host/dev-properties.ts";
import {
  BUNDLE_DIRECTORY,
  DEV_ATTACH_FILE,
  DEV_CONTRIBUTIONS_FILE,
  DEV_OPTIONAL_DESCRIPTOR,
  HostProperty,
  OPEN_SURFACE_PROPERTY,
  stickyNotificationGroupId
} from "./host/host-contract.ts";
import { writeHostProject } from "./host/host-project.ts";
import { planBuild } from "./plan.ts";
import { renderProjectGate } from "./project-gate.ts";
import { requiredPlugins } from "./requirements.ts";

const CONFIG_FILE = "intellij-svelte.config.ts";
const CONFIG_EXPORT = "config";
const HOST_FOLDER = "host";
const configModuleSchema = z.object({ [CONFIG_EXPORT]: configSchema });
const packageSchema = z.object({ version: z.string() });

async function loadConfig(root: string) {
  const file = path.join(root, CONFIG_FILE);
  const parsed = configModuleSchema.safeParse(await import(pathToFileURL(file).href));
  if (!parsed.success) {
    throw new Error(`${file} must export \`${CONFIG_EXPORT}\`: ${z.prettifyError(parsed.error)}`);
  }

  return parsed.data.config;
}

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
  pluginBundle
}: {
  pluginXml: string;
  declaredFiles: readonly PlannedFile[];
  /** `declarative.resourceBundle`. */
  pluginBundle: string | undefined;
}) {
  const model = await extensionModel();
  const points = new Map(model.extensionPoints.map(point => [point.name, point]));
  const topics = new Map(model.listenerTopics.map(topic => [topic.listenerInterface, topic]));
  const facts = {
    resources: resourceDigests(declaredFiles),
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
        content: `${JSON.stringify({ contributions }, undefined, 2)}\n`
      },
      [`${HostPlace.RESOURCES}/META-INF/${DEV_OPTIONAL_DESCRIPTOR}`]: {
        content: "<idea-plugin/>\n"
      }
    }
  };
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
  isAttached = false
}: {
  root: string;
  isMinified: boolean;
  isDevelopment: boolean;
  isAttached?: boolean;
}) {
  const config = await loadConfig(root);
  const { manifest } = config;
  if (config.bridge !== undefined && config.bridge.classes.length > 0) {
    await writeProjectBridgeTypes({
      root,
      outDir: config.outDir,
      classes: config.bridge.classes
    });
  }

  const version =
    manifest.version ?? packageSchema.parse(JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))).version;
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
    entrySource: renderEntryModule(plan),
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
  }

  const declared = planDeclared({
    config,
    root
  });
  const pluginXml = renderPluginXml({
    manifest,
    version,
    plan,
    required: requiredPlugins(moduleIds).filter(
      id => !(config.declarative?.depends ?? []).some(({ plugin }) => plugin === id)
    ),
    declared
  });
  const descriptor = isDevelopment
    ? await developmentDescriptor({
        pluginXml,
        declaredFiles: declared.files,
        pluginBundle: config.declarative?.resourceBundle
      })
    : {
        pluginXml,
        declaredFiles: declared.files,
        files: {}
      };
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
      entrySource: renderDevelopmentEntryModule(plan),
      outDir,
      ignoredFolders: [path.basename(path.resolve(root, config.outDir))],
      alias: pluginAliases(config)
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
    devOpenHint: plan.map(kind => kind.devOpenHint).find(hint => hint !== undefined),
    properties: {
      pluginName: manifest.id,
      pluginVersion: version,
      pluginSinceBuild: manifest.sinceBuild
    }
  };
}
