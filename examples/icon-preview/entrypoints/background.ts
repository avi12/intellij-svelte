import { defineBackground } from "intellij-svelte/entrypoints";
import { ProviderKind } from "intellij-svelte/enums";
import { refreshProviders } from "intellij-svelte/ide";

import { settings } from "./shared/settings.ts";

export const background = defineBackground(() => {
  // The editors that opened before the plugin was ready, and the setting the user changes, are drawn again
  settings.subscribe(() => {
    void refreshProviders(ProviderKind.INLAYS);
  });
});
