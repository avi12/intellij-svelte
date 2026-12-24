// The names the rewritten modules, the registry and the framework find each other by.

/** Where the class registry of a development run is. */
export const CLASSES_KEY = "svelte-hot.classes";
/**
 * Where the private fields of the living instances are: a function that gives an object the record of its own, by the
 * symbol each name became.
 */
export const HELD_KEY = "svelte-hot.held";
/** Where the framework says how to run code whose holds in the IDE can be undone on their own. */
export const RELEASE_SCOPE_KEY = "intellij-svelte.release-scope";
