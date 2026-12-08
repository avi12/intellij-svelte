<script lang="ts" module>
  import { defineSettingsPage } from "intellij-svelte/entrypoints";

  export const settingsPage = defineSettingsPage({ title: "Env Keeper" });
</script>

<script lang="ts">
  import { CheckBox, Panel } from "intellij-svelte/components";

  import { settings } from "./shared/settings.ts";
</script>

<Panel class="settings">
  <CheckBox bind:isSelected={$settings.isMasking}>Hide values in the Variables tab</CheckBox>
</Panel>

<style>
  .settings {
    padding: 12px;
  }
</style>
