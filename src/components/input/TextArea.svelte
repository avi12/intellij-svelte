<!--
@component
Text over several lines.

@example
<TextArea bind:value={notes} rows={4} label="Notes" />
-->
<script lang="ts">
  import { focusElement } from "#src/components/widget/focus.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { TextAreaProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { valueEventSchema } from "#src/protocol/names/widget-events.js";

  let { value = $bindable(""), oninput, onsubmit, ...rest }: TextAreaProps = $props();
  let element: unknown = $state.raw();

  /** Gives the area the keyboard: `bind:this={area}`, then `area.focus()`. */
  export function focus() {
    focusElement(element);
  }
</script>

<Widget
  isSubmittedOnEnter={onsubmit !== undefined}
  oninput={parsedHandler({
    schema: valueEventSchema,
    handler(event) {
      value = event.value;
      oninput?.(event);
    }
  })}
  onsubmit={parsedHandler({
    schema: valueEventSchema,
    handler: event => onsubmit?.(event)
  })}
  tag={Tag.TEXT_AREA}
  {value}
  {...rest}
  bind:element
/>
