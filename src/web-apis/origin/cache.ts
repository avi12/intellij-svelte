// The web's `Cache`: responses kept in one SQLite file, opened for each operation so nothing stays held.

import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { z } from "zod";

import { fetch } from "#src/web-apis/network/fetch.js";
import { dataFolder } from "#src/web-apis/runtime/environment/data-folder.js";

const BUSY_MILLISECONDS = 5000;
const PARTIAL_CONTENT = 206;
const SCHEMA = `
CREATE TABLE IF NOT EXISTS caches (name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS entries (cache TEXT NOT NULL, url TEXT NOT NULL, requestHeaders TEXT NOT NULL, status INTEGER NOT NULL, statusText TEXT NOT NULL, headers TEXT NOT NULL, body BLOB);
`;

const headersSchema = z.array(z.tuple([z.string(), z.string()]));

/** How `match` and its kin compare requests. */
export interface CacheQueryOptions {
  ignoreSearch?: boolean;
  ignoreMethod?: boolean;
  ignoreVary?: boolean;
}

/** Runs work on the caches' file and closes it. */
export function withCacheFile<Result>(work: (sqlite: DatabaseSync) => Result) {
  const sqlite = new DatabaseSync(join(dataFolder("caches"), "caches.sqlite"), { timeout: BUSY_MILLISECONDS });
  try {
    sqlite.exec(SCHEMA);
    return work(sqlite);
  } finally {
    sqlite.close();
  }
}

function toRequest(input: Request | URL | string) {
  return input instanceof Request ? input : new Request(input);
}

function withoutPart({ url, ignoreSearch }: { url: string; ignoreSearch: boolean }) {
  const parsed = new URL(url);
  parsed.hash = "";

  if (ignoreSearch) {
    parsed.search = "";
  }

  return parsed.href;
}

function readHeaders(text: unknown) {
  return new Headers(headersSchema.parse(JSON.parse(String(text))));
}

/** The stored entries of one cache, or of all, that answer a request. */
export function findEntries(
  sqlite: DatabaseSync,
  {
    cache,
    request,
    options: { ignoreSearch = false, ignoreMethod = false, ignoreVary = false }
  }: {
    cache: string | null;
    request: Request | URL | string | undefined;
    options: CacheQueryOptions;
  }
) {
  const rows =
    cache === null
      ? sqlite.prepare("SELECT rowid, * FROM entries ORDER BY rowid").all()
      : sqlite.prepare("SELECT rowid, * FROM entries WHERE cache = ? ORDER BY rowid").all(cache);
  if (request === undefined) {
    return rows;
  }

  const wanted = toRequest(request);
  const isOtherMethod = !ignoreMethod && wanted.method !== "GET";
  if (isOtherMethod) {
    return [];
  }

  const url = withoutPart({
    url: wanted.url,
    ignoreSearch
  });
  return rows.filter(row => {
    const stored = withoutPart({
      url: String(row["url"]),
      ignoreSearch
    });
    const vary = readHeaders(row["headers"]).get("vary")?.split(",") ?? [];
    const storedHeaders = readHeaders(row["requestHeaders"]);
    const isVariantSame =
      ignoreVary || vary.every(name => storedHeaders.get(name.trim()) === wanted.headers.get(name.trim()));
    return stored === url && isVariantSame;
  });
}

/** The response a stored row holds. */
export function toResponse(row: Record<string, unknown>) {
  const body = row["body"] instanceof Uint8Array ? Uint8Array.from(row["body"]) : null;
  return new Response(body, {
    status: Number(row["status"]),
    statusText: String(row["statusText"]),
    headers: readHeaders(row["headers"])
  });
}

/**
 * The web's `Cache`.
 *
 * @example
 *   const cache = await caches.open("v1");
 *   await cache.add("https://example.com/data.json");
 *   const response = await cache.match("https://example.com/data.json");
 */
export class Cache {
  private readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  async match(request: Request | URL | string, options: CacheQueryOptions = {}) {
    const [first] = await this.matchAll(request, options);
    return first;
  }

  // Positional, as the web's matchAll is.
  async matchAll(request?: Request | URL | string, options: CacheQueryOptions = {}) {
    return withCacheFile(sqlite =>
      findEntries(sqlite, {
        cache: this.name,
        request,
        options
      }).map(toResponse)
    );
  }

  async keys(request?: Request | URL | string, options: CacheQueryOptions = {}) {
    return withCacheFile(sqlite =>
      findEntries(sqlite, {
        cache: this.name,
        request,
        options
      }).map(row => new Request(String(row["url"]), { headers: readHeaders(row["requestHeaders"]) }))
    );
  }

  async put(request: Request | URL | string, response: Response) {
    const key = toRequest(request);
    const isStorable = key.method === "GET" && /^https?:/u.test(key.url);
    if (!isStorable) {
      throw new TypeError("Cache.put: only GET requests over http or https are stored");
    }

    const isPartial = response.status === PARTIAL_CONTENT || response.headers.get("vary")?.includes("*") === true;
    if (isPartial) {
      throw new TypeError("Cache.put: a partial response, or one that varies by *, is not stored");
    }

    const body = response.body ? new Uint8Array(await response.arrayBuffer()) : null;
    withCacheFile(sqlite => {
      this.remove(sqlite, {
        request: key,
        options: {}
      });
      sqlite
        .prepare("INSERT INTO entries VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(
          this.name,
          key.url,
          JSON.stringify([...key.headers]),
          response.status,
          response.statusText,
          JSON.stringify([...response.headers]),
          body
        );
    });
  }

  async add(request: Request | URL | string) {
    await this.addAll([request]);
  }

  async addAll(requests: readonly (Request | URL | string)[]) {
    const fetched = await Promise.all(
      requests.map(async input => {
        const request = toRequest(input);
        const response = await fetch(request.clone());
        if (!response.ok) {
          throw new TypeError(`Cache.addAll: ${request.url} answered ${response.status}`);
        }

        return {
          request,
          response
        };
      })
    );
    for (const { request, response } of fetched) {
      await this.put(request, response);
    }
  }

  async delete(request: Request | URL | string, options: CacheQueryOptions = {}) {
    return withCacheFile(sqlite =>
      this.remove(sqlite, {
        request,
        options
      })
    );
  }

  private remove(
    sqlite: DatabaseSync,
    { request, options }: { request: Request | URL | string; options: CacheQueryOptions }
  ) {
    const found = findEntries(sqlite, {
      cache: this.name,
      request,
      options
    });
    for (const row of found) {
      sqlite.prepare("DELETE FROM entries WHERE rowid = ?").run(Number(row["rowid"]));
    }

    return found.length > 0;
  }
}
