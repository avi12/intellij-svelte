<!--
@component
One line of text.

@example
<TextField bind:value={title} placeholder="New todo" onsubmit={add} />
-->
<script lang="ts">
  import { focusElement } from "#src/components/widget/focus.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { TextFieldProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { valueEventSchema } from "#src/protocol/names/widget-events.js";

  let { value = $bindable(""), isPassword = false, oninput, onsubmit, ...rest }: TextFieldProps = $props();
  let element: unknown = $state.raw();

  /** Gives the field the keyboard: `bind:this={field}`, then `field.focus()`. */
  export function focus() {
    focusElement(element);
  }
</script>

<Widget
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
  tag={isPassword ? Tag.PASSWORD_FIELD : Tag.TEXT_FIELD}
  {value}
  {...rest}
  bind:element
/>
