import { ideLink } from "#src/ide/connection.js";
import { untilAborted } from "#src/lib/abort.js";
import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";

/**
 * What `queryIndex` and `allIndexKeys` reject with when the project has no index: the IDE is still building it, or
 * builds none for this project. Nothing was searched, so it does not mean there are no matches. Do without the index,
 * or ask again when `onIndexStateChanged` says there is one.
 *
 * @example
 * const headings = await allIndexKeys("headings").catch(error => {
 *   if (!(error instanceof IndexUnavailableError)) throw error; // `headings` is undefined: there is no index
 * });
 */
export class IndexUnavailableError extends Error {
  override readonly name: string = "IndexUnavailableError";
  /** The index that was asked for, without `.index.ts`. */
  readonly indexName: string;

  /**
   * An error that names the index and what to do without one.
   *
   * @param indexName - The index's file name, without `.index.ts`.
   */
  constructor(indexName: string) {
    super(
      `the project has no index to read "${indexName}" from: check hasIndex() first, or ask again when onIndexStateChanged() says there is one`
    );
    this.indexName = indexName;
  }
}

/** How long `queryIndex` and `allIndexKeys` wait for an index, and what ends the wait early. Nothing is required. */
export interface IndexReadOptions {
  /**
   * How long to wait for an index, in milliseconds (`60_000` when left out): `0` reads what there is now, `Infinity`
   * waits for as long as it takes. An index that is there is read whole, however long that takes.
   */
  timeoutMs?: number | undefined;
  /** Ends the wait when it aborts: the call rejects with the signal's reason, as an aborted `fetch` does. */
  signal?: AbortSignal | undefined;
}

const DEFAULT_TIMEOUT_MS = 60_000;

/** The limit as the wire carries it: JSON has no `Infinity`, so null is no limit. */
function wireTimeout(timeoutMs: number) {
  const isDuration = timeoutMs >= 0;
  if (!isDuration) {
    throw new RangeError(`timeoutMs is ${timeoutMs}: give 0 or more milliseconds, or Infinity to wait with no limit`);
  }

  return timeoutMs === Infinity ? null : Math.ceil(timeoutMs);
}

/** Asks the host, which waits for an index up to the limit and says in its answer whether it had one to read. */
async function askInTime<Answer>({
  options: { timeoutMs = DEFAULT_TIMEOUT_MS, signal },
  ask
}: {
  options: IndexReadOptions;
  ask: (timeoutMs: number | null) => Promise<Answer>;
}) {
  signal?.throwIfAborted();
  return untilAborted({
    work: ask(wireTimeout(timeoutMs)),
    signal
  });
}

/**
 * Where a key occurs in the project's files, as the index of `<name>.index.ts` holds it. It reads the IDE's index
 * storage, so it opens no file. While there is no index it waits for one, up to a minute unless `options` says otherwise.
 *
 * @example
 * const uses = await queryIndex("headings", "Setup");
 * const rightNow = await queryIndex("headings", "Setup", { timeoutMs: 0 });
 * const everyKey = await queryIndex("headings", undefined, { signal });
 *
 * @param name - The index's file name, without `.index.ts`.
 * @param key - The text of the `key` group to look for; every key when left out.
 * @param options - How long to wait for an index, and a signal that ends the wait.
 * @returns Each occurrence, by key, path and offset: the key, the file's absolute path, and the offsets of the key in its document.
 * @throws {IndexUnavailableError} When the project had no index to read in that time.
 */
export async function queryIndex(name: string, key?: string, options: IndexReadOptions = {}) {
  const answer = await askInTime({
    options,
    ask: timeoutMs =>
      ideLink().sendMessage(IndexesMessageType.QUERY_INDEX, {
        name,
        key,
        timeoutMs
      })
  });
  if (!answer.hasIndex) {
    throw new IndexUnavailableError(name);
  }

  return answer.occurrences;
}

/**
 * Every key the index of `<name>.index.ts` found in the project's files, each once, sorted. While there is no index it
 * waits for one, up to a minute unless `options` says otherwise.
 *
 * @example
 * const headings = await allIndexKeys("headings");
 * const rightNow = await allIndexKeys("headings", { timeoutMs: 0 });
 * console.error(headings.join(", "));
 *
 * @param name - The index's file name, without `.index.ts`.
 * @param options - How long to wait for an index, and a signal that ends the wait.
 * @returns The keys.
 * @throws {IndexUnavailableError} When the project had no index to read in that time.
 */
export async function allIndexKeys(name: string, options: IndexReadOptions = {}) {
  const answer = await askInTime({
    options,
    ask: timeoutMs =>
      ideLink().sendMessage(IndexesMessageType.ALL_INDEX_KEYS, {
        name,
        timeoutMs
      })
  });
  if (!answer.hasIndex) {
    throw new IndexUnavailableError(name);
  }

  return answer.keys;
}
