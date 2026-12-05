import path from "node:path";

import { HostPlace } from "#src/manifest/files.js";

import { HOTSWAP_PROPERTY, RESOURCES_PROPERTY, USER_CLASSPATH_FILE, USER_CLASSPATH_PROPERTY } from "./host-contract.ts";

/**
 * Where the host of a development run finds the host project's resources, and the folder `dev` talks to it through.
 *
 * @param hostDirectory - The host project.
 * @returns The properties by name.
 * @example
 *   const properties = developmentProperties(hostDirectory);
 */
export function developmentProperties(hostDirectory: string) {
  return {
    [RESOURCES_PROPERTY]: path.join(hostDirectory, HostPlace.RESOURCES),
    [HOTSWAP_PROPERTY]: path.join(hostDirectory, ".intellijPlatform", "hotswap"),
    [USER_CLASSPATH_PROPERTY]: path.join(hostDirectory, USER_CLASSPATH_FILE)
  };
}
