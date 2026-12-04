<!--
@component
The IDE's popup beside an anchor.

@example
<Popup bind:isOpen>
  {#snippet anchor()}<Button onclick={() => (isOpen = true)}>Filter</Button>{/snippet}
  <CheckBox>Open only</CheckBox>
</Popup>
-->
<script lang="ts">
  import Panel from "#src/components/layout/Panel.svelte";
  import type { PopupProps } from "#src/components/widget/props/overlay.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  let { anchor, children, isOpen = $bindable(false), onclose, ...rest }: PopupProps = $props();

  function dismiss() {
    isOpen = false;
    onclose?.();
  }
</script>

<Widget {isOpen} onclose={dismiss} tag={Tag.POPUP} {...rest}>
  <Panel>{@render anchor()}</Panel>
  <Panel>
    {#if isOpen}
      {@render children?.()}
    {/if}
  </Panel>
</Widget>
