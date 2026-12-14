import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";

const PROPERTY_KEY = "intellij-svelte.storage";
/** A key of its own, so a change another project made reaches the right area. */
const SYNC_PROPERTY_KEY = "intellij-svelte.storage.sync";
const entriesSchema = z.record(z.string(), z.string());

/** What changed under one key of a `Storage`; a side is left out where the key was not there. */
export interface StorageItemChange {
  readonly oldValue?: string;
  readonly newValue?: string;
}

/** Hears the keys of a `Storage` that changed. */
export type StorageListener = (changes: Readonly<Record<string, StorageItemChange>>) => void;

/** The writes of one `update`, in order. */
type StorageWrites = readonly (readonly [key: string, value: string | undefined])[];

function parseEntries(stored: string) {
  return entriesSchema.safeParse(JSON.parse(stored)).data;
}

/** Applies a change of the IDE-wide store, as the host reports it, to `localStorage`. */
export function applyPropertyChange({ key, value }: { key: string; value: string }) {
  if (key === PROPERTY_KEY) {
    localStorage.receive(value);
  }

  if (key === SYNC_PROPERTY_KEY) {
    syncStorage.receive(value);
  }
}

/**
 * Where a storage area is kept: nowhere (the session), the IDE (every project), the open project, or the IDE's
 * settings that Settings Sync carries to the user's other machines.
 */
export const StorageScope = {
  SESSION: "session",
  APPLICATION: "application",
  PROJECT: "project",
  SYNC: "sync"
} as const;

/** One of `StorageScope`'s values. */
export type StorageScope = (typeof StorageScope)[keyof typeof StorageScope];

/**
 * The web's `Storage`: synchronous `getItem`, `setItem`, `removeItem`,
 * `clear`, `key` and `length`, over a copy held in memory. A persistent area
 * is read from the IDE once, before any component mounts, and every change is
 * written back in the background.
 */
export class Storage {
  private readonly entries = new Map<string, string>();
  private readonly scope: StorageScope;
  private readonly listeners = new Set<() => void>();
  private readonly changeListeners = new Set<StorageListener>();

  constructor(scope: StorageScope) {
    this.scope = scope;
  }

  get length() {
    return this.entries.size;
  }

  key(iKey: number) {
    return [...this.entries.keys()][iKey] ?? null;
  }

  getItem(key: string) {
    return this.entries.get(key) ?? null;
  }

  // Positional, as the web's Storage is.
  setItem(key: string, value: string) {
    this.update([[key, String(value)]]);
  }

  removeItem(key: string) {
    this.update([[key, undefined]]);
  }

  clear() {
    this.update([...this.entries.keys()].map(key => [key, undefined] as const));
  }

  /** Writes several keys at once (`undefined` removes one): saved once, and the listeners are told once. */
  update(items: StorageWrites) {
    const changes = this.apply(items);
    this.persist();
    this.tellChanges(changes);
  }

  /** Hears every change of this area, this plugin's and another project's; returns what stops it. */
  onChange(listener: StorageListener) {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  /** Hears of a change another open project made to this area; returns what stops it. */
  onExternalChange(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Takes the stored text another open project wrote, and tells the listeners. */
  receive(stored: string) {
    const parsed = parseEntries(stored);
    if (!parsed) {
      return;
    }

    const removed = [...this.entries.keys()].filter(key => !Object.hasOwn(parsed, key));
    const changes = this.apply([...removed.map(key => [key, undefined] as const), ...Object.entries(parsed)]);
    this.tellChanges(changes);
    for (const listener of this.listeners) {
      listener();
    }
  }

  /** Reads what the IDE holds for this area; a session area has nothing to read. */
  async load() {
    if (!this.isPersistent) {
      return;
    }

    const stored = await ideLink().sendMessage(PropertiesMessageType.READ_PROPERTY, this.property);
    for (const [key, value] of Object.entries(parseEntries(stored ?? "{}") ?? {})) {
      this.entries.set(key, value);
    }
  }

  private apply(items: StorageWrites) {
    const changes: Record<string, StorageItemChange> = {};
    for (const [key, value] of items) {
      const oldValue = this.entries.get(key);
      if (value === oldValue) {
        continue;
      }

      if (value === undefined) {
        this.entries.delete(key);
      } else {
        this.entries.set(key, value);
      }

      changes[key] = {
        ...(oldValue === undefined ? {} : { oldValue }),
        ...(value === undefined ? {} : { newValue: value })
      };
    }
    return changes;
  }

  private tellChanges(changes: Readonly<Record<string, StorageItemChange>>) {
    if (Object.keys(changes).length === 0) {
      return;
    }

    for (const listener of this.changeListeners) {
      listener(changes);
    }
  }

  private get isPersistent() {
    return this.scope !== StorageScope.SESSION;
  }

  private get property() {
    const isRoaming = this.scope === StorageScope.SYNC;
    return {
      key: isRoaming ? SYNC_PROPERTY_KEY : PROPERTY_KEY,
      isGlobal: this.scope !== StorageScope.PROJECT,
      isRoaming
    };
  }

  private persist() {
    if (!this.isPersistent) {
      return;
    }

    ideLink().notify(PropertiesMessageType.WRITE_PROPERTY, {
      ...this.property,
      value: JSON.stringify(Object.fromEntries(this.entries))
    });
  }
}

/**
 * The web's `localStorage`, kept by the IDE for every project.
 *
 * @example
 *   localStorage.setItem("filter", "open");
 */
export const localStorage = new Storage(StorageScope.APPLICATION);

/**
 * The web's `sessionStorage`: gone when the IDE closes the project.
 *
 * @example
 *   sessionStorage.setItem("lastRun", String(Date.now()));
 */
export const sessionStorage = new Storage(StorageScope.SESSION);

/**
 * What the web has no word for: storage that belongs to the open project.
 *
 * @example
 *   const filter = projectStorage.getItem("filter") ?? "all";
 */
export const projectStorage = new Storage(StorageScope.PROJECT);

/**
 * What `chrome.storage.sync` keeps: every project's, and carried to the user's other machines by the IDE's
 * Settings Sync.
 *
 * @example
 *   syncStorage.setItem("accent", "teal");
 */
export const syncStorage = new Storage(StorageScope.SYNC);

const AREAS: Readonly<Record<StorageScope, Storage>> = {
  [StorageScope.SESSION]: sessionStorage,
  [StorageScope.APPLICATION]: localStorage,
  [StorageScope.PROJECT]: projectStorage,
  [StorageScope.SYNC]: syncStorage
};

/** The storage area of a scope: `localStorage` for the IDE's, `projectStorage` for the project's, `syncStorage` for the roaming one, `sessionStorage` for none. */
export function storageOf(scope: StorageScope) {
  return AREAS[scope];
}

/**
 * Reads the persistent areas from the IDE; `runPlugin` awaits it before the first component mounts.
 *
 * @example
 *   await loadStorage();
 */
export async function loadStorage() {
  await Promise.all([localStorage.load(), projectStorage.load(), syncStorage.load()]);
}
