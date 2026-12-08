<script lang="ts">
  import { Button, Panel } from "intellij-svelte/components";

  interface Props {
    options: readonly string[];
    value: string;
  }

  let { options, value = $bindable() }: Props = $props();
</script>

<Panel class="chips">
  {#each options as option (option)}
    <Button class={["chip", { chosen: option === value }]} onclick={() => (value = option)}>{option}</Button>
  {/each}
</Panel>

<style>
  .chips {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 4px;
  }

  .chip {
    padding: 2px 10px;
    border-radius: 10px;
    background-color: light-dark(#e4e4e7, #43454a);

    &.chosen {
      background-color: #4f8cff;
      color: #ffffff;
    }
  }
</style>
