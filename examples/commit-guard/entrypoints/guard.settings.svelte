<script lang="ts" module>
  import { defineSettingsPage } from "intellij-svelte/entrypoints";

  export const settingsPage = defineSettingsPage({
    title: "Commit Guard",
    isProjectLevel: true
  });
</script>

<script lang="ts">
  import { CheckBox, Panel } from "intellij-svelte/components";

  import { settings } from "./shared/settings.ts";
</script>

<Panel class="settings">
  <CheckBox bind:isSelected={$settings.isCheckingMessage}>Require a Conventional Commits message</CheckBox>
  <CheckBox bind:isSelected={$settings.isCheckingLeftovers}>Stop debugger statements and focused tests</CheckBox>
</Panel>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }
</style>
