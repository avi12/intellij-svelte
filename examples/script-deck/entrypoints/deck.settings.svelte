<script lang="ts" module>
  import { defineSettingsPage } from "intellij-svelte/entrypoints";

  export const settingsPage = defineSettingsPage({
    title: "Script Deck",
    isProjectLevel: true
  });
</script>

<script lang="ts">
  import { Label, Panel } from "intellij-svelte/components";

  import ManagerPicker from "./shared/ManagerPicker.svelte";
  import { settings } from "./shared/settings.ts";
</script>

<Panel class="settings">
  <Label>Run scripts with</Label>
  <ManagerPicker bind:value={$settings.packageManager} />
</Panel>

<style>
  .settings {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 12px;
  }
</style>
