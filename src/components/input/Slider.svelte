<!--
@component
A number picked by dragging.

@example
<Slider bind:value={volume} min={0} max={100} label="Volume" />
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { SliderProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { numberEventSchema } from "#src/protocol/names/widget-events.js";

  let { value = $bindable(0), oninput, ...rest }: SliderProps = $props();
</script>

<Widget
  oninput={parsedHandler({
    schema: numberEventSchema,
    handler(event) {
      value = event.value;
      oninput?.(event);
    }
  })}
  tag={Tag.SLIDER}
  {value}
  {...rest}
/>
