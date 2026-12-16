<script lang="ts">
  import Button from "#src/components/input/Button.svelte";

  // Passes its props through, as an app's own icon button does
  const { label, isEnabled = true, onclick }: {
     label: string;
     isEnabled?: boolean;
     onclick: () => void 
  } = $props();
</script>

<Button class="icon" icon="AllIcons.Actions.Restart" {isEnabled} {label} {onclick} tooltip={label} />

<style>
  .icon {
    padding: 4px;
    background-color: transparent;
    cursor: pointer;
  }
</style>
