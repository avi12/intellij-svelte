// Its own file: a running app keeps the copy of `runtime-patch.ts` it started with, so the engine, which is replaced
// live, could not import a name that file only gained since.

/** Where the development run draws what is waiting to be drawn, and learns of a new version that could not be. */
export const SETTLE_KEY = "intellij-svelte.settle";
