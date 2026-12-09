// The SQLite file behind one database: its tables, and the queries over records and index entries.

import { createHash } from "node:crypto";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { deserialize, serialize } from "node:v8";

import { z } from "zod";

import { dataFolder } from "#src/web-apis/runtime/environment/data-folder.js";

import { decodeKey, encodeKey, rangeClause } from "./keys.ts";

const FOLDER = "indexeddb";
const BUSY_MILLISECONDS = 5000;
const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (name TEXT NOT NULL, version INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS stores (name TEXT PRIMARY KEY, keyPath TEXT NOT NULL, isGenerated INTEGER NOT NULL, nextKey INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS indexes (store TEXT NOT NULL, name TEXT NOT NULL, keyPath TEXT NOT NULL, isUnique INTEGER NOT NULL, multiEntry INTEGER NOT NULL, PRIMARY KEY (store, name));
CREATE TABLE IF NOT EXISTS records (store TEXT NOT NULL, key BLOB NOT NULL, value BLOB NOT NULL, PRIMARY KEY (store, key));
CREATE TABLE IF NOT EXISTS entries (store TEXT NOT NULL, name TEXT NOT NULL, indexKey BLOB NOT NULL, key BLOB NOT NULL, PRIMARY KEY (store, name, indexKey, key));
`;

const keyPathSchema = z.union([z.string(), z.array(z.string())]).nullable();

/** Where a record's key, or an index's, is found in a value; `null` is a key given beside it. */
export type KeyPath = z.infer<typeof keyPathSchema>;

/** The path stored as text. */
export function readKeyPath(text: unknown) {
  return keyPathSchema.parse(JSON.parse(String(text)));
}

/** Where the files of the databases are. */
export function databasesFolder() {
  return dataFolder(FOLDER);
}

/** The file of a database: named by a hash, so no name clashes with another by case or by a character. */
export function databaseFile(name: string) {
  return join(databasesFolder(), `${createHash("sha256").update(name).digest("hex")}.sqlite`);
}

/** Opens (and makes, when missing) a database's file. */
export function openStorage(file: string) {
  const sqlite = new DatabaseSync(file, { timeout: BUSY_MILLISECONDS });
  sqlite.exec(SCHEMA);
  return sqlite;
}

/** A name and version of the database in that file. */
export function readMeta(sqlite: DatabaseSync) {
  const row = sqlite.prepare("SELECT name, version FROM meta").get();
  return (
    row && {
      name: String(row["name"]),
      version: Number(row["version"])
    }
  );
}

function memberOf({ holder, member }: { holder: unknown; member: string }) {
  const isHolder = holder !== null && holder !== undefined;
  const found: unknown = isHolder ? Object.getOwnPropertyDescriptor(Object(holder), member)?.value : undefined;
  return found;
}

/** The value at a key path of a value; `undefined` where there is none. */
export function valueAtPath({ value, keyPath }: { value: unknown; keyPath: string | string[] }) {
  const paths = Array.isArray(keyPath) ? keyPath : [keyPath];
  const found = paths.map(path => {
    let holder = value;
    for (const member of path.split(".").filter(Boolean)) {
      holder = memberOf({
        holder,
        member
      });
    }

    return holder;
  });
  if (Array.isArray(keyPath)) {
    return found.includes(undefined) ? undefined : found;
  }

  return found[0];
}

/** The stored bytes of a value; what cannot be cloned is a `DataCloneError`. */
export function encodeValue(value: unknown) {
  try {
    return serialize(value);
  } catch (cause) {
    throw new DOMException(`The value cannot be stored: ${String(cause)}`, "DataCloneError");
  }
}

/** The value those bytes were made from. */
export function decodeValue(bytes: unknown) {
  const value: unknown = bytes instanceof Uint8Array ? deserialize(bytes) : undefined;
  return value;
}

function blob(value: unknown) {
  return value instanceof Uint8Array ? value : new Uint8Array();
}

/** Which records to look at: a store's, or one of its indexes'. */
export interface Source {
  readonly store: string;
  readonly index: string | null;
}

/** Where a walk is: the last record seen. */
export interface Position {
  readonly key: Uint8Array;
  readonly primaryKey: Uint8Array;
}

/** What to read: the records in a range, after a position, in an order, at most `limit`. */
export interface Selection {
  readonly source: Source;
  readonly query: unknown;
  readonly isReverse?: boolean;
  readonly isUnique?: boolean;
  readonly after?: Position | null;
  readonly limit?: number | undefined;
}

/** The records a selection names, each with its key in the source, its primary key and its value. */
export function selectRecords(
  sqlite: DatabaseSync,
  { source, query, isReverse = false, isUnique = false, after = null, limit }: Selection
) {
  const isIndex = source.index !== null;
  const column = isIndex ? "entries.indexKey" : "records.key";
  const from = isIndex
    ? "entries JOIN records ON records.store = entries.store AND records.key = entries.key WHERE entries.store = ? AND entries.name = ?"
    : "records WHERE records.store = ?";
  const names = source.index === null ? [source.store] : [source.store, source.index];
  const range = rangeClause({
    query,
    column
  });
  const conditions = range.clause ? [range.clause] : [];
  const values: (string | Uint8Array)[] = [...names, ...range.values];
  if (after) {
    const beyond = isReverse ? "<" : ">";
    if (isUnique || !isIndex) {
      conditions.push(`${column} ${beyond} ?`);
      values.push(after.key);
    } else {
      conditions.push(`(${column} ${beyond} ? OR (${column} = ? AND records.key ${beyond} ?))`);
      values.push(after.key, after.key, after.primaryKey);
    }
  }

  const direction = isReverse ? "DESC" : "ASC";
  // `prevunique` gives each index key's first primary key, as the web does.
  const primaryDirection = isUnique ? "ASC" : direction;
  const where = conditions.map(condition => ` AND ${condition}`).join("");
  const sql = `SELECT ${column} AS key, records.key AS primaryKey, records.value AS value FROM ${from}${where} ORDER BY ${column} ${direction}, records.key ${primaryDirection}`;
  const rows = sqlite.prepare(sql).all(...values);
  const distinct = isUnique
    ? rows.filter((row, iRow) => Buffer.compare(blob(row["key"]), blob(rows[iRow - 1]?.["key"])) !== 0)
    : rows;
  return distinct.slice(0, limit || undefined).map(row => ({
    key: blob(row["key"]),
    primaryKey: blob(row["primaryKey"]),
    value: row["value"]
  }));
}

/** Takes the records of a store inside a query away, with their index entries. */
export function deleteRecords(sqlite: DatabaseSync, { store, query }: { store: string; query: unknown }) {
  const { clause, values } = rangeClause({
    query,
    column: "key"
  });
  const where = clause ? ` AND ${clause}` : "";
  sqlite.prepare(`DELETE FROM entries WHERE store = ?${where}`).run(store, ...values);
  sqlite.prepare(`DELETE FROM records WHERE store = ?${where}`).run(store, ...values);
}

/** Puts a record's entries into one index; a taken key of a unique index is a `ConstraintError`. */
export function addEntries(
  sqlite: DatabaseSync,
  {
    store,
    index,
    key,
    value
  }: {
    store: string;
    index: {
      name: string;
      keyPath: string | string[];
      isUnique: boolean;
      isMultiEntry: boolean;
    };
    key: Uint8Array;
    value: unknown;
  }
) {
  const found = valueAtPath({
    value,
    keyPath: index.keyPath
  });
  const isSpread = index.isMultiEntry && Array.isArray(found);
  const candidates: unknown[] = [found].flat(isSpread ? 1 : 0);
  for (const candidate of candidates) {
    let indexKey: Uint8Array;
    try {
      indexKey = encodeKey(candidate);
    } catch {
      continue;
    }

    const taken =
      index.isUnique &&
      sqlite
        .prepare("SELECT 1 FROM entries WHERE store = ? AND name = ? AND indexKey = ? AND key <> ?")
        .get(store, index.name, indexKey, key);
    if (taken) {
      throw new DOMException(
        `The index "${index.name}" is unique and already has ${String(decodeKey(indexKey))}`,
        "ConstraintError"
      );
    }

    sqlite.prepare("INSERT OR IGNORE INTO entries VALUES (?, ?, ?, ?)").run(store, index.name, indexKey, key);
  }
}
