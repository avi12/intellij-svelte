<!--
@component
A check box with its text.

@example
<CheckBox bind:isSelected={isDone}>Done</CheckBox>
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { CheckBoxProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectedEventSchema } from "#src/protocol/names/widget-events.js";

  let { isSelected = $bindable(false), onchange, ...rest }: CheckBoxProps = $props();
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
  tag={Tag.CHECK_BOX}
  {...rest}
/>
