// Keeps what a page's module mounted, so an update can take it down once the module mounted again, and carries what
// the user typed over to the page that comes up. The page's own Svelte is passed in: this module imports nothing
const FIELDS = "input, textarea, select";
/** What was typed, by field, waiting for the next mount; it outlives an update. */
const typed = new Map();
/** What a retired run mounted: it stays on screen until something takes its place. */
const stale = [];

/** The page's fields by what names each across a remount, which builds new elements under new ids. */
function fields() {
  const seen = new Map();
  return [...document.querySelectorAll(FIELDS)].map(field => {
    const name = `${field.tagName}|${field.getAttribute("aria-label") ?? field.getAttribute("name") ?? field.type}`;
    const index = seen.get(name) ?? 0;
    seen.set(name, index + 1);
    return {
      key: `${name}|${index}`,
      field
    };
  });
}

function restore() {
  for (const { key, field } of fields()) {
    const value = typed.get(key);
    const isChanged = value !== undefined && value !== field.value;
    if (isChanged) {
      field.value = value;
      // As if typed, so what the page binds to the field follows
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
}

function remember() {
  typed.clear();
  for (const { key, field } of fields()) {
    // A file input's value cannot be set, and a toggle's says nothing of its state
    const isKept = !["file", "checkbox", "radio"].includes(field.type) && field.value !== "";
    if (isKept) {
      typed.set(key, field.value);
    }
  }
}

function unmountStale() {
  for (const { instance, unmount } of stale.splice(0)) {
    void unmount(instance);
  }
}

/** For the client, once a run succeeded: one that mounted nothing leaves nothing of the old one. */
globalThis.webHotDropStale = unmountStale;

/** For the client, once a run failed: what it retired is mounted still, and the next run's to take down. */
globalThis.webHotKeepStale = () => {
  for (const { keep } of stale.splice(0)) {
    keep();
  }
};

/** A `mount` that remembers, and what retires all it mounted. */
export function createMounts({ mount: mountComponent, tick, unmount }) {
  const mounted = [];
  function mount(...parts) {
    // Read before the new fields stand beside the old ones
    if (stale.length > 0) {
      remember();
    }

    // A mount that throws leaves what is shown
    const instance = mountComponent(...parts);
    unmountStale();
    mounted.push(instance);
    void tick().then(restore);
    return instance;
  }

  return {
    mount,
    unmountAll() {
      stale.push(
        ...mounted.splice(0).map(instance => ({
          instance,
          unmount,
          keep: () => mounted.push(instance)
        }))
      );
    }
  };
}
