import { z } from "zod";

import { storageOf, StorageScope } from "#src/web-apis/storage/storage.js";

const DEFAULT_KEY = "settings";
const storedSchema = z.record(z.string(), z.unknown());

/** What `defineSettings` throws for a schema that cannot fill in a setting nobody has saved yet. */
export class SettingsDefaultsError extends Error {
  override readonly name: string = "SettingsDefaultsError";
}

function readStored(raw: string | null) {
  if (raw === null) {
    return {};
  }

  try {
    const parsed = storedSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/**
 * The plugin's settings as one typed object, kept in the IDE's storage and checked by a zod schema: what is
 * missing or no longer fits falls back to the schema's defaults. Define it once in a module and import it wherever
 * the settings are read: a settings page, an action, a provider. It is also a Svelte store, so a component reads
 * `$settings.name` and binds to it.
 *
 * @example
 * export const settings = defineSettings({ schema: z.object({ isCompact: z.boolean().default(false) }) });
 * settings.set({ isCompact: true });
 * const { isCompact } = settings.get();
 *
 * @param options - The `schema` (an object whose every setting has a default); the `scope`, the IDE's
 *   (`StorageScope.APPLICATION`, the default), the open project's (`StorageScope.PROJECT`) or one Settings Sync
 *   carries to the user's other machines (`StorageScope.SYNC`); and the `key` the object is stored under, for a
 *   plugin with more than one.
 * @returns `get()`, `set(partial)` and `subscribe(listener)`, which hears the settings now and after every `set`,
 *   and returns what stops it.
 */
export function defineSettings<Schema extends z.ZodObject>({
  schema,
  scope = StorageScope.APPLICATION,
  key = DEFAULT_KEY
}: {
  schema: Schema;
  scope?: StorageScope;
  key?: string;
}) {
  type Settings = z.output<Schema>;
  type Listener = (settings: Settings) => void;

  const defaults = schema.safeParse({});
  if (!defaults.success) {
    throw new SettingsDefaultsError(
      `defineSettings: every setting needs a default, like z.boolean().default(false).\n${z.prettifyError(defaults.error)}`
    );
  }

  const fallback: Settings = defaults.data;
  const listeners = new Set<Listener>();
  const storage = storageOf(scope);
  let cached: {
    raw: string | null;
    settings: Settings;
  } | null = null;

  function get() {
    const raw = storage.getItem(key);
    const isCurrent = cached?.raw === raw;
    if (cached && isCurrent) {
      return cached.settings;
    }

    const parsed = schema.safeParse(readStored(raw));
    const settings = parsed.success ? parsed.data : fallback;
    cached = {
      raw,
      settings
    };
    return settings;
  }

  function tell() {
    const current = get();
    for (const listener of listeners) {
      listener(current);
    }
  }

  storage.onChange(changes => {
    if (Object.hasOwn(changes, key)) {
      tell();
    }
  });

  return {
    /** The settings now, defaults filled in. Read it when needed, not once at the top of a module. */
    get,
    /** Changes the settings named, keeps the rest, saves, and tells every listener; throws for a value the schema rejects. */
    set(changes: Partial<z.input<Schema>>) {
      const settings = schema.parse({
        ...get(),
        ...changes
      });
      const stored = JSON.stringify(settings);
      const isUnchanged = storage.getItem(key) === stored;
      storage.setItem(key, stored);

      // The storage tells of a change only, and a `set` is heard either way
      if (isUnchanged) {
        tell();
      }
    },
    /** Calls `listener` with the settings now and after every change, one made through `storage` or by another project too; returns what stops it. */
    subscribe(listener: Listener) {
      listeners.add(listener);
      listener(get());
      return () => {
        listeners.delete(listener);
      };
    }
  };
}
