<!--
@component
A radio button with its text, as `<input type="radio">`: the buttons that bind one `group` are the choices.

@example
<Radio bind:group={size} value="small">Small</Radio>
<Radio bind:group={size} value="large">Large</Radio>
-->
<script generics="Value" lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { RadioProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectedEventSchema } from "#src/protocol/names/widget-events.js";

  let { value, group = $bindable(), onchange, ...rest }: RadioProps<Value> = $props();
</script>

<Widget
  isSelected={group === value}
  onchange={parsedHandler({
    schema: selectedEventSchema,
    handler() {
      group = value;
      onchange?.({ value });
    }
  })}
  tag={Tag.RADIO}
  {...rest}
/>
