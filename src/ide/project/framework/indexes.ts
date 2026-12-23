import { ideLink } from "#src/ide/connection.js";
import type { CapabilityWaitOptions } from "#src/ide/project/capabilities/capability-wait.js";
import { waitLimit } from "#src/ide/project/capabilities/capability-wait.js";
import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";

/**
 * Where a key occurs in the project's files, as the index of `<name>.index.ts` holds it. It reads the IDE's index
 * storage, so it opens no file. While there is no index it waits for one, up to a minute unless `options` says
 * otherwise; a provider does not wait, and one that lets the error through answers nothing.
 *
 * @example
 * const uses = await queryIndex("headings", "Setup");
 * const rightNow = await queryIndex("headings", "Setup", { timeoutMs: 0 });
 * const everyKey = await queryIndex("headings", undefined, { signal });
 *
 * @param name - The index's file name, without `.index.ts`.
 * @param key - The text of the `key` group to look for; every key when left out.
 * @param options - How long to wait for an index, and a signal that ends the call.
 * @returns Each occurrence, by key, path and offset: the key, the file's absolute path, and the offsets of the key in its document.
 * @throws {CapabilityUnavailableError} When the project had no index to read in that time.
 */
export async function queryIndex(name: string, key?: string, options: CapabilityWaitOptions = {}) {
  return ideLink().sendMessage(
    IndexesMessageType.QUERY_INDEX,
    {
      name,
      key,
      ...waitLimit(options)
    },
    { signal: options.signal }
  );
}

/**
 * Every key the index of `<name>.index.ts` found in the project's files, each once, sorted. While there is no index it
 * waits for one, up to a minute unless `options` says otherwise; a provider does not wait.
 *
 * @example
 * const headings = await allIndexKeys("headings");
 * const rightNow = await allIndexKeys("headings", { timeoutMs: 0 });
 * console.error(headings.join(", "));
 *
 * @param name - The index's file name, without `.index.ts`.
 * @param options - How long to wait for an index, and a signal that ends the call.
 * @returns The keys.
 * @throws {CapabilityUnavailableError} When the project had no index to read in that time.
 */
export async function allIndexKeys(name: string, options: CapabilityWaitOptions = {}) {
  return ideLink().sendMessage(
    IndexesMessageType.ALL_INDEX_KEYS,
    {
      name,
      ...waitLimit(options)
    },
    { signal: options.signal }
  );
}
