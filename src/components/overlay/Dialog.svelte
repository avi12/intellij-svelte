<!--
@component
The IDE's modal dialog.

@example
<Dialog title="Rename" bind:isOpen onok={rename}><TextField bind:value={name} /></Dialog>
-->
<script lang="ts">
  import Panel from "#src/components/layout/Panel.svelte";
  import type { DialogProps } from "#src/components/widget/props/overlay.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  let { children, isOpen = $bindable(false), error = null, onok, oncancel, ...rest }: DialogProps = $props();

  function end(report: (() => void) | undefined) {
    isOpen = false;
    report?.();
  }
</script>

<Widget {error} {isOpen} oncancel={() => end(oncancel)} onok={() => end(onok)} tag={Tag.DIALOG} {...rest}>
  {#if isOpen}
    <Panel>{@render children?.()}</Panel>
  {/if}
</Widget>
