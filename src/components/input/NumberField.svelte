<!--
@component
A number the user types or steps.

@example
<NumberField bind:value={size} min={8} max={32} label="Size" />
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { NumberFieldProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { numberEventSchema } from "#src/protocol/names/widget-events.js";

  let { value = $bindable(0), oninput, ...rest }: NumberFieldProps = $props();
</script>

<Widget
  oninput={parsedHandler({
    schema: numberEventSchema,
    handler(event) {
      value = event.value;
      oninput?.(event);
    }
  })}
  tag={Tag.NUMBER_FIELD}
  {value}
  {...rest}
/>
