<script lang="ts">
  import { Button, Label, Panel } from "intellij-svelte/components";

  interface Props {
    text: string;
    onnext(): void | Promise<void>;
    ondismiss(): void | Promise<void>;
  }

  const { text, onnext, ondismiss }: Props = $props();
</script>

<Panel class="step-note">
  <Label isBold>{text}</Label>
  <Button onclick={onnext}>Next</Button>
  <Button onclick={ondismiss}>Dismiss</Button>
</Panel>

<style>
  .step-note {
    display: flex;
    gap: 8px;
    padding: 8px;
  }
</style>
