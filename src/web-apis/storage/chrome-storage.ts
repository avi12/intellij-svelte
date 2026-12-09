import { z } from "zod";

import { createChromeEvent } from "#src/web-apis/events.js";
import type { ChromeEvent } from "#src/web-apis/events.js";

import { StorageAreaName } from "./enums.ts";
import { localStorage, projectStorage, sessionStorage, syncStorage } from "./storage.ts";
import type { Storage, StorageItemChange } from "./storage.ts";

/** What changed under one key, as `chrome.storage.StorageChange`. */
export interface StorageChange {
  readonly oldValue?: unknown;
  readonly newValue?: unknown;
}

/** The changes of one write, by key. */
export type StorageChanges = Readonly<Record<string, StorageChange>>;

/** Which keys to read: one, several, an object of defaults, or everything. */
export type StorageKeys = string | readonly string[] | Readonly<Record<string, unknown>> | null;

/** One area of `storage`, with the members of `chrome.storage.StorageArea`. Values are kept as JSON. */
export interface StorageArea {
  get(keys?: StorageKeys): Promise<Record<string, unknown>>;
  getKeys(): Promise<string[]>;
  getBytesInUse(keys?: string | readonly string[] | null): Promise<number>;
  set(items: Readonly<Record<string, unknown>>): Promise<void>;
  remove(keys: string | readonly string[]): Promise<void>;
  clear(): Promise<void>;
  readonly onChanged: ChromeEvent<[changes: StorageChanges]>;
}

/** A value `localStorage.setItem` wrote as plain text is read back as that text. */
function decode(stored: string) {
  try {
    return z.unknown().parse(JSON.parse(stored));
  } catch {
    return stored;
  }
}

function decodeChange({ oldValue, newValue }: StorageItemChange) {
  const change: StorageChange = {
    ...(oldValue === undefined ? {} : { oldValue: decode(oldValue) }),
    ...(newValue === undefined ? {} : { newValue: decode(newValue) })
  };
  return change;
}

function decodeChanges(changes: Readonly<Record<string, StorageItemChange>>) {
  const decoded: StorageChanges = Object.fromEntries(
    Object.entries(changes).map(([key, change]) => [key, decodeChange(change)])
  );
  return decoded;
}

function keysOf(backing: Storage) {
  return Array.from({ length: backing.length }, (_, iKey) => backing.key(iKey)).filter(key => key !== null);
}

function listOf(keys: string | readonly string[]) {
  return typeof keys === "string" ? [keys] : keys;
}

function isKeyList(keys: Exclude<StorageKeys, null>): keys is string | readonly string[] {
  return typeof keys === "string" || Array.isArray(keys);
}

function readItems({ backing, keys }: { backing: Storage; keys: readonly string[] }) {
  return Object.fromEntries(
    keys.flatMap(key => {
      const stored = backing.getItem(key);
      return stored === null ? [] : [[key, decode(stored)]];
    })
  );
}

function createArea(backing: Storage) {
  const changed = createChromeEvent<[changes: StorageChanges]>({
    start: () => backing.onChange(changes => changed.dispatch(decodeChanges(changes)))
  });
  const area: StorageArea = {
    async get(keys = null) {
      if (keys === null) {
        return readItems({
          backing,
          keys: keysOf(backing)
        });
      }

      if (isKeyList(keys)) {
        return readItems({
          backing,
          keys: listOf(keys)
        });
      }

      return {
        ...keys,
        ...readItems({
          backing,
          keys: Object.keys(keys)
        })
      };
    },
    async getKeys() {
      return keysOf(backing);
    },
    async getBytesInUse(keys = null) {
      const counted = keys === null ? keysOf(backing) : listOf(keys);
      let total = 0;
      for (const key of counted) {
        const stored = backing.getItem(key);
        total += stored === null ? 0 : Buffer.byteLength(key) + Buffer.byteLength(stored);
      }

      return total;
    },
    async set(items) {
      backing.update(
        Object.entries(items).flatMap(([key, value]) => {
          // `undefined`, a function and a symbol have no JSON, so they are skipped as Chrome skips them
          const encoded: string | undefined = JSON.stringify(value);
          return encoded === undefined ? [] : [[key, encoded] as const];
        })
      );
    },
    async remove(keys) {
      backing.update(listOf(keys).map(key => [key, undefined] as const));
    },
    async clear() {
      backing.clear();
    },
    onChanged: changed.event
  };
  return area;
}

const BACKINGS: Readonly<Record<StorageAreaName, Storage>> = {
  [StorageAreaName.LOCAL]: localStorage,
  [StorageAreaName.SESSION]: sessionStorage,
  [StorageAreaName.PROJECT]: projectStorage,
  [StorageAreaName.SYNC]: syncStorage
};

const anyChanged = createChromeEvent<[changes: StorageChanges, areaName: StorageAreaName]>({
  start() {
    const stops = Object.values(StorageAreaName).map(areaName =>
      BACKINGS[areaName].onChange(changes => anyChanged.dispatch(decodeChanges(changes), areaName))
    );
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }
});

/**
 * `chrome.storage`: `local` (every project), `sync` (every project, and the user's other machines through the
 * IDE's Settings Sync), `session` (until the project closes) and `project` (the open project, which Chrome has no
 * word for). The same entries as `localStorage`, `syncStorage`, `sessionStorage` and `projectStorage`, as JSON
 * values.
 *
 * @example
 *   await storage.local.set({ filter: { isOpen: true } });
 *   const { filter } = await storage.local.get("filter");
 *   storage.onChanged.addListener((changes, areaName) => console.error(areaName, changes));
 */
export const storage = {
  local: createArea(localStorage),
  session: createArea(sessionStorage),
  project: createArea(projectStorage),
  sync: createArea(syncStorage),
  onChanged: anyChanged.event
} as const;
