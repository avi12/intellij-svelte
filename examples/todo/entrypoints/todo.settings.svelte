<script lang="ts" module>
  import { defineSettingsPage } from "intellij-svelte/entrypoints";

  export const settingsPage = defineSettingsPage({ title: "Svelte Todo" });
</script>

<script lang="ts">
  import { Button, CheckBox, Label, Panel, TextField } from "intellij-svelte/components";
  import { secrets } from "intellij-svelte/ide";

  import { settings } from "./shared/settings.ts";

  const TOKEN_KEY = "syncToken";
  let token = $state("");
  let tokenStatus = $state("Checking…");

  async function refreshStatus() {
    tokenStatus = (await secrets.get(TOKEN_KEY)) === null ? "No token saved" : "A token is saved";
  }

  async function saveToken() {
    await secrets.set(TOKEN_KEY, token);
    token = "";
    await refreshStatus();
  }

  async function forgetToken() {
    await secrets.delete(TOKEN_KEY);
    await refreshStatus();
  }

  void refreshStatus();
</script>

<Panel class="settings-page">
  <CheckBox bind:isSelected={$settings.isShowingDone}>Show done todos</CheckBox>
  <Panel class="token-row">
    <TextField class="token-field" placeholder="Sync token" bind:value={token} />
    <Button isEnabled={token.length > 0} onclick={saveToken}>Save token</Button>
    <Button onclick={forgetToken}>Forget</Button>
  </Panel>
  <Label>{tokenStatus}</Label>
</Panel>

<style>
  .settings-page {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px;
  }

  .token-row {
    display: flex;
    gap: 8px;
  }

  .token-field {
    flex: 1;
  }

  @media (width <= 480px) {
    .token-row {
      flex-direction: column;
    }
  }
</style>
