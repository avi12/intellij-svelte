import path from "node:path";

import { z } from "zod";

import { type Declared, writeDeclared } from "#src/manifest/plan.js";
import {
  HOST_PACKAGE,
  HOST_PROPERTIES_FILE,
  HOTSWAP_PROPERTY,
  PLUGIN_XML_FILE,
  RESOURCES_PROPERTY,
  USER_CLASSPATH_FILE,
  USER_CLASSPATH_PROPERTY,
  USER_CODE_FOLDER
} from "#src/pipeline/host/host-contract.js";
import { HOST_TEMPLATE } from "#src/pipeline/host/host-project.js";
import type { HostFile } from "#src/pipeline/kinds/definition.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";

import { runStep, toolchain } from "./addon.ts";

const developmentPropertiesSchema = z.strictObject({
  [RESOURCES_PROPERTY]: z.string(),
  [HOTSWAP_PROPERTY]: z.string(),
  [USER_CLASSPATH_PROPERTY]: z.string()
});

/**
 * Copies the Kotlin host the package ships over a host project.
 *
 * @example
 * copyHostTemplate({ hostDirectory: ".intellij-svelte/host", isBuildOnly: true });
 *
 * @param options - The host project, and whether only the build's own files are wanted, without the host's sources.
 */
export function copyHostTemplate({
  hostDirectory,
  isBuildOnly = false
}: {
  hostDirectory: string;
  isBuildOnly?: boolean;
}) {
  runStep({
    step: toolchain().copyHostTemplate,
    input: {
      template: HOST_TEMPLATE,
      hostDirectory,
      isBuildOnly
    },
    schema: z.null()
  });
}

/**
 * Copies the Kotlin host the package ships into the project's output folder
 * and writes what makes it this plugin: the descriptor, the host's properties,
 * the planned files and a package of its own. The plugin author never opens it.
 *
 * @param options - Where the host goes, the plugin's id, the descriptor text, what the host reads from its
 *   properties, the files the entrypoint kinds add (with the project folder the copied ones are relative to) and
 *   what the config declares.
 * @throws {Error} When the host speaks another protocol version than this package, or a file to copy is missing.
 * @example
 *   writeHostProject({ hostDirectory, pluginId, pluginXml, properties: {}, root, files: {}, declared });
 */
export function writeHostProject({
  hostDirectory,
  pluginId,
  pluginXml,
  properties,
  root,
  files,
  declared
}: {
  hostDirectory: string;
  pluginId: string;
  pluginXml: string;
  properties: Readonly<Record<string, string>>;
  root: string;
  files: Readonly<Record<string, HostFile>>;
  declared: Declared;
}) {
  runStep({
    step: toolchain().writeHostProject,
    input: {
      template: HOST_TEMPLATE,
      hostDirectory,
      pluginId,
      pluginXml,
      properties,
      root: path.resolve(root),
      files,
      contract: {
        hostPackage: HOST_PACKAGE,
        userCodeFolder: USER_CODE_FOLDER,
        pluginXmlFile: PLUGIN_XML_FILE,
        hostPropertiesFile: HOST_PROPERTIES_FILE,
        protocolVersion: PROTOCOL_VERSION
      }
    },
    schema: z.null()
  });
  writeDeclared({
    hostDirectory,
    declared
  });
  // Last, so that it covers every file written above
  runStep({
    step: toolchain().namespaceHost,
    input: {
      hostDirectory,
      pluginId,
      hostPackage: HOST_PACKAGE,
      userCodeFolder: USER_CODE_FOLDER
    },
    schema: z.null()
  });
}

/**
 * Where the host of a development run finds the host project's resources, and the folder `dev` talks to it through.
 *
 * @param hostDirectory - The host project.
 * @returns The properties by name.
 * @example
 *   const properties = developmentProperties(hostDirectory);
 */
export function developmentProperties(hostDirectory: string) {
  return runStep({
    step: toolchain().developmentProperties,
    input: {
      hostDirectory,
      resourcesProperty: RESOURCES_PROPERTY,
      hotswapProperty: HOTSWAP_PROPERTY,
      userClasspathProperty: USER_CLASSPATH_PROPERTY,
      userClasspathFile: USER_CLASSPATH_FILE
    },
    schema: developmentPropertiesSchema
  });
}
