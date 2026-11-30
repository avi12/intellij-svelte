<script lang="ts" module>
  import { defineSettingsPage } from "intellij-svelte/entrypoints";

  export const settingsPage = defineSettingsPage({ title: "Icon preview" });
</script>

<script lang="ts">
  import { CheckBox, Label, Panel } from "intellij-svelte/components";

  import { settings } from "./shared/settings.ts";
</script>

<Panel class="settings-page">
  <CheckBox bind:isSelected={$settings.isLoadingRemote}>Load remote images</CheckBox>
  <Label>Fetches https links to SVG and raster images, in the background, with a size and time limit</Label>
  <CheckBox bind:isSelected={$settings.isReadingOutsideProject}>Read image files outside the project</CheckBox>
  <Label>Without it only files inside the open project are read</Label>
</Panel>

<style>
  .settings-page {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }
</style>
