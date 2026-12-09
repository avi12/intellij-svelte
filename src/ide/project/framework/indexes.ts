import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * Where a key occurs in the project's files, as the index of `<name>.index.ts` holds it. It reads the IDE's index
 * storage, so it opens no file, and it waits while the IDE is indexing.
 *
 * @example
 * const uses = await queryIndex("headings", "Setup");
 * for (const { path, start, end } of uses) console.error(path, start, end);
 *
 * @param name - The index's file name, without `.index.ts`.
 * @param key - The text of the `key` group to look for; every key when left out.
 * @returns Each occurrence: the key, the file's absolute path, and the offsets of the key in its document.
 */
export function queryIndex(name: string, key?: string) {
  return ideLink().sendMessage(MessageType.QUERY_INDEX, {
    name,
    key
  });
}

/**
 * Every key the index of `<name>.index.ts` found in the project's files, each once, sorted.
 *
 * @example
 * const headings = await allIndexKeys("headings");
 * console.error(headings.join(", "));
 *
 * @param name - The index's file name, without `.index.ts`.
 * @returns The keys.
 */
export function allIndexKeys(name: string) {
  return ideLink().sendMessage(MessageType.ALL_INDEX_KEYS, { name });
}
