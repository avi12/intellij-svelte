import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

// A jar is a zip: its central directory, at the end, lists every entry with where its bytes are.
const END_SIGNATURE = 0x06054b50;
const ENTRY_SIGNATURE = 0x02014b50;
const END_RECORD_SIZE = 22;
const MAX_COMMENT = 0xffff;
const STORED = 0;
const DEFLATED = 8;
const ENTRY_COUNT_AT = 10;
const DIRECTORY_OFFSET_AT = 16;
const ENTRY_HEADER_SIZE = 46;
const LOCAL_HEADER_SIZE = 30;
const LOCAL_NAME_LENGTH_AT = 26;
const LOCAL_EXTRA_LENGTH_AT = 28;
const LIB_FOLDERS = ["lib", path.join("lib", "modules")] as const;

function endOfDirectory(jar: Buffer) {
  const searchFrom = Math.max(0, jar.length - END_RECORD_SIZE - MAX_COMMENT);
  for (let offset = jar.length - END_RECORD_SIZE; offset >= searchFrom; offset--) {
    if (jar.readUInt32LE(offset) === END_SIGNATURE) {
      return offset;
    }
  }

  return -1;
}

function unpack({ jar, method, start, size }: { jar: Buffer; method: number; start: number; size: number }) {
  const data = jar.subarray(start, start + size);
  if (method === STORED) {
    return data;
  }

  return method === DEFLATED ? inflateRawSync(data) : Buffer.alloc(0);
}

/**
 * The entries of a jar by name, read from its central directory without unpacking anything.
 *
 * @param jar - The bytes of the jar.
 * @returns A map from entry name to the function that returns the entry's bytes.
 */
function jarEntries(jar: Buffer) {
  const entries = new Map<string, () => Buffer>();
  const end = endOfDirectory(jar);
  if (end < 0) {
    return entries;
  }

  const count = jar.readUInt16LE(end + ENTRY_COUNT_AT);
  let cursor = jar.readUInt32LE(end + DIRECTORY_OFFSET_AT);
  for (let index = 0; index < count && jar.readUInt32LE(cursor) === ENTRY_SIGNATURE; index++) {
    const method = jar.readUInt16LE(cursor + 10);
    const size = jar.readUInt32LE(cursor + 20);
    const nameLength = jar.readUInt16LE(cursor + 28);
    const extraLength = jar.readUInt16LE(cursor + 30);
    const commentLength = jar.readUInt16LE(cursor + 32);
    const localOffset = jar.readUInt32LE(cursor + 42);
    const name = jar.toString("utf8", cursor + ENTRY_HEADER_SIZE, cursor + ENTRY_HEADER_SIZE + nameLength);
    entries.set(name, () =>
      unpack({
        jar,
        method,
        start:
          localOffset +
          LOCAL_HEADER_SIZE +
          jar.readUInt16LE(localOffset + LOCAL_NAME_LENGTH_AT) +
          jar.readUInt16LE(localOffset + LOCAL_EXTRA_LENGTH_AT),
        size
      })
    );
    cursor += ENTRY_HEADER_SIZE + nameLength + extraLength + commentLength;
  }

  return entries;
}

function jarsOf(ideHome: string) {
  return LIB_FOLDERS.filter(folder => existsSync(path.join(ideHome, folder))).flatMap(folder =>
    readdirSync(path.join(ideHome, folder), { withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith(".jar"))
      .map(entry => path.join(ideHome, folder, entry.name))
  );
}

/**
 * Reads files out of the jars of an IDE (`lib` and `lib/modules`): the first jar that holds an entry gives it.
 *
 * @param options - The IDE folder and the entry names, like `themes/metadata/IntelliJPlatform.themeMetadata.json`.
 * @returns The text of each entry by its name; a name no jar holds is left out.
 */
export function readIdeJarEntries({ ideHome, names }: { ideHome: string; names: readonly string[] }) {
  const found = new Map<string, string>();
  for (const jarFile of jarsOf(ideHome)) {
    const entries = jarEntries(readFileSync(jarFile));
    const wanted = names.filter(name => !found.has(name) && entries.has(name));
    for (const name of wanted) {
      found.set(name, entries.get(name)?.().toString("utf8") ?? "");
    }
  }

  return found;
}

/**
 * Reads every file of the IDE's jars whose name matches, as `readIdeJarEntries` reads named ones.
 *
 * @example
 * readIdeJarEntriesMatching({ ideHome, pattern: /^themes\/.+\.theme\.json$/u });
 * @param options - The IDE folder and the pattern an entry name must match.
 * @returns The text of each entry by its name; the first jar that holds a name gives it.
 */
export function readIdeJarEntriesMatching({ ideHome, pattern }: { ideHome: string; pattern: RegExp }) {
  const found = new Map<string, string>();
  for (const jarFile of jarsOf(ideHome)) {
    const entries = jarEntries(readFileSync(jarFile));
    for (const [name, read] of entries) {
      const isWanted = pattern.test(name) && !found.has(name);
      if (isWanted) {
        found.set(name, read().toString("utf8"));
      }
    }
  }

  return found;
}
