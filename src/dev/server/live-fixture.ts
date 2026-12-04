import type { PluginFeature } from "#src/app/feature.js";

import type { LiveFeature } from "./live-plugin.ts";

/**
 * A feature as the development entry lists it, for a test: each one made is a changed one.
 *
 * @param feature - The feature.
 * @returns The entry's description of it.
 * @example
 *   await runPluginInDevelopment({ liveFeatures: [liveFixture(checkinFeature({}))] });
 */
export function liveFixture(feature: PluginFeature) {
  const live: LiveFeature = {
    key: "fixture",
    inputs: [feature],
    feature
  };
  return live;
}
