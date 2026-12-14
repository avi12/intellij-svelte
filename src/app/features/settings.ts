import type { Component } from "svelte";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { SettingsMessageType } from "#src/protocol/areas/ui/settings.js";
import { runApplyHandlers } from "#src/settings/apply-button.js";

/**
 * Makes each settings page a surface the host may open: the page mounts when the Settings dialog shows it and
 * unmounts when the dialog closes, as a tool window does.
 *
 * @param pages - The component of each page, by its surface (`settings:<name>`).
 * @returns The feature `runPlugin` attaches.
 */
export function settingsPagesFeature(pages: Readonly<Record<string, Component>>) {
  return ({ surfaces, link }: PluginFeatureContext) => {
    link.onMessage(SettingsMessageType.SETTINGS_APPLY, runApplyHandlers);
    for (const [surface, component] of Object.entries(pages)) {
      surfaces.set(surface, component);
    }
  };
}
