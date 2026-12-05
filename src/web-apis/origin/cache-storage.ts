// The web's `caches`.

import { Cache, findEntries, toResponse, withCacheFile } from "./cache.ts";
import type { CacheQueryOptions } from "./cache.ts";

function names() {
  return withCacheFile(sqlite =>
    sqlite
      .prepare("SELECT name FROM caches ORDER BY rowid")
      .all()
      .map(row => String(row["name"]))
  );
}

/**
 * The web's `CacheStorage`, kept in the plugin's data folder.
 *
 * @example
 *   const cache = await caches.open("v1");
 *   const hit = await caches.match("https://example.com/data.json");
 */
export const caches = {
  async open(name: string) {
    withCacheFile(sqlite => sqlite.prepare("INSERT OR IGNORE INTO caches VALUES (?)").run(name));
    return new Cache(name);
  },
  async has(name: string) {
    return names().includes(name);
  },
  async keys() {
    return names();
  },
  async delete(name: string) {
    return withCacheFile(sqlite => {
      sqlite.prepare("DELETE FROM entries WHERE cache = ?").run(name);
      return sqlite.prepare("DELETE FROM caches WHERE name = ?").run(name).changes > 0;
    });
  },
  // Positional, as the web's match is.
  async match(request: Request | URL | string, options: CacheQueryOptions = {}) {
    return withCacheFile(sqlite => {
      const [first] = findEntries(sqlite, {
        cache: null,
        request,
        options
      });
      return first && toResponse(first);
    });
  }
};
