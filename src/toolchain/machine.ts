import { homedir } from "node:os";

/**
 * The OS, home folder and environment of this process, as the addon's lookups read them.
 *
 * @example
 *   const input = { ideHome, machine: thisMachine() };
 */
export function thisMachine() {
  return {
    platform: process.platform,
    home: homedir(),
    env: process.env
  };
}
