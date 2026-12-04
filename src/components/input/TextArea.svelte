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
  import { Tag } from "#src/protocol/names/tag.js";
  import { valueEventSchema } from "#src/protocol/names/widget-events.js";

  let { value = $bindable(""), oninput, onsubmit, ...rest }: TextAreaProps = $props();
  let element: unknown;

  /** Gives the area the keyboard: `bind:this={area}`, then `area.focus()`. */
  export function focus() {
    focusElement(element);
  }
</script>

<svelte:element
  this={Tag.TEXT_AREA}
  bind:this={element}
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
  {value}
  {...rest}
></svelte:element>
