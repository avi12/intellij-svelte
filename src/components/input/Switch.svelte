<!--
@component
An on/off switch with its text.

@example
<Switch bind:isSelected={isLive}>Live updates</Switch>
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { SwitchProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectedEventSchema } from "#src/protocol/names/widget-events.js";

  let { isSelected = $bindable(false), onchange, ...rest }: SwitchProps = $props();
</script>

<Widget
  {isSelected}
  onchange={parsedHandler({
    schema: selectedEventSchema,
    handler(event) {
      isSelected = event.isSelected;
      onchange?.(event);
    }
  })}
  tag={Tag.SWITCH}
  {...rest}
/>
