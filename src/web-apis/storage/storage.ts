import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

const PROPERTY_KEY = "intellij-svelte.storage";
const entriesSchema = z.record(z.string(), z.string());

function parseEntries(stored: string) {
  return entriesSchema.safeParse(JSON.parse(stored)).data;
}

/** Applies a change of the IDE-wide store, as the host reports it, to `localStorage`. */
export function applyPropertyChange({ key, value }: { key: string; value: string }) {
  if (key === PROPERTY_KEY) {
    localStorage.receive(value);
  }
}

/** Where a storage area is kept: nowhere (the session), the IDE (every project) or the open project. */
export const StorageScope = {
  SESSION: "session",
  APPLICATION: "application",
  PROJECT: "project"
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
    this.entries.set(key, String(value));
    this.persist();
  }

  removeItem(key: string) {
    this.entries.delete(key);
    this.persist();
  }

  clear() {
    this.entries.clear();
    this.persist();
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

    this.entries.clear();
    for (const [key, value] of Object.entries(parsed)) {
      this.entries.set(key, value);
    }
    for (const listener of this.listeners) {
      listener();
    }
  }

  /** Reads what the IDE holds for this area; a session area has nothing to read. */
  async load() {
    if (!this.isPersistent) {
      return;
    }

    const stored = await ideLink().sendMessage(MessageType.READ_PROPERTY, this.property);
    for (const [key, value] of Object.entries(parseEntries(stored ?? "{}") ?? {})) {
      this.entries.set(key, value);
    }
  }

  private get isPersistent() {
    return this.scope !== StorageScope.SESSION;
  }

  private get property() {
    return {
      key: PROPERTY_KEY,
      isGlobal: this.scope === StorageScope.APPLICATION
    };
  }

  private persist() {
    if (!this.isPersistent) {
      return;
    }

    ideLink().notify(MessageType.WRITE_PROPERTY, {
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

const AREAS: Readonly<Record<StorageScope, Storage>> = {
  [StorageScope.SESSION]: sessionStorage,
  [StorageScope.APPLICATION]: localStorage,
  [StorageScope.PROJECT]: projectStorage
};

/** The storage area of a scope: `localStorage` for the IDE's, `projectStorage` for the project's, `sessionStorage` for neither. */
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
  await Promise.all([localStorage.load(), projectStorage.load()]);
}
