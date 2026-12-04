// A cache whose entries are kept until their source says they changed: a file by its modification time, a web
// response by its ETag. Within `freshMs` an entry is returned without asking the source at all; after it the source
// is asked with what the cache holds, and answers either "unchanged" or the new value. Failures are remembered
// briefly so a missing file or a dead link is not asked again on every keystroke, and callers that ask for the same
// key while it loads share one load.

/** What a source answers when asked about a key it may already have given a value for. */
export type Fetched<Value> =
  | {
      isUnchanged: true;
    }
  | {
      isUnchanged?: false;
      value: Value;
      validator: string;
    };

interface Entry<Value> {
  value: Value | null;
  validator: string | null;
  checkedAt: number;
  isFailed: boolean;
}

export interface ValidatedCacheOptions {
  /** How long an entry is trusted without asking its source. */
  freshMs: number;
  /** How long a failure is remembered. */
  failedMs: number;
  /** The clock, in milliseconds; tests move it. */
  now?: () => number;
}

/**
 * A cache of values by key that asks the source only when an entry has gone stale.
 *
 * @param options - How long entries are fresh and failures remembered, and optionally the clock.
 * @returns `get(key, fetch)`, `peek(key)` and `size`.
 */
export function createValidatedCache<Value>({ freshMs, failedMs, now = Date.now }: ValidatedCacheOptions) {
  const entries = new Map<string, Entry<Value>>();
  const loading = new Map<string, Promise<Value | null>>();

  function isFresh(entry: Entry<Value>) {
    return now() - entry.checkedAt < (entry.isFailed ? failedMs : freshMs);
  }

  async function load({
    key,
    entry,
    fetch
  }: {
    key: string;
    entry: Entry<Value> | undefined;
    fetch: (previous: { validator: string } | null) => Promise<Fetched<Value>>;
  }) {
    try {
      const previous = entry?.validator ? { validator: entry.validator } : null;
      const fetched = await fetch(previous);
      if (fetched.isUnchanged && entry) {
        entry.checkedAt = now();
        entry.isFailed = false;
        return entry.value;
      }

      if (fetched.isUnchanged) {
        throw new Error("the source said unchanged for a value never given");
      }

      entries.set(key, {
        value: fetched.value,
        validator: fetched.validator,
        checkedAt: now(),
        isFailed: false
      });
      return fetched.value;
    } catch {
      entries.set(key, {
        value: null,
        validator: null,
        checkedAt: now(),
        isFailed: true
      });
      return null;
    } finally {
      loading.delete(key);
    }
  }

  return {
    /** The value of `key`: kept while fresh, revalidated or fetched when not; `null` for a failure. */
    get(key: string, fetch: (previous: { validator: string } | null) => Promise<Fetched<Value>>) {
      const entry = entries.get(key);
      if (entry && isFresh(entry)) {
        return Promise.resolve(entry.value);
      }

      const inFlight = loading.get(key);
      if (inFlight) {
        return inFlight;
      }

      const started = load({
        key,
        entry,
        fetch
      });
      loading.set(key, started);
      return started;
    },
    /** What is kept for `key` without asking anyone: `undefined` when never loaded, `null` after a failure. */
    peek(key: string) {
      return entries.get(key)?.value;
    },
    get size() {
      return entries.size;
    }
  };
}
