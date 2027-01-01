<!--
@component
Text over several lines.

@example
<TextArea bind:value={notes} rows={4} label="Notes" />
-->
<script lang="ts">
  import { sendToElement } from "#src/components/widget/element-message.js";
  import { focusElement } from "#src/components/widget/focus.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { TextAreaProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectionRangeEventSchema, valueEventSchema } from "#src/protocol/names/widget-events.js";

  let { value = $bindable(""), oninput, onsubmit, onselectionchange, ...rest }: TextAreaProps = $props();
  let element: unknown = $state.raw();
  let selection = $state.raw({
    selectionStart: 0,
    selectionEnd: 0
  });

  /** Gives the area the keyboard: `bind:this={area}`, then `area.focus()`. */
  export function focus() {
    focusElement(element);
  }

  /**
   * Selects from one position to another, or puts the caret there when they are equal:
   * `area.setSelectionRange({ selectionStart: 0, selectionEnd: 5 })`.
   */
  export function setSelectionRange(range: { selectionStart: number; selectionEnd: number }) {
    selection = range;
    // Not `selection`: reading the state would make a calling effect run again at every move of the caret
    sendToElement({
      element,
      message: range
    });
  }

  /** Where the selection is now, as `{ selectionStart, selectionEnd }`: `area.getSelectionRange()`. */
  export function getSelectionRange() {
    return selection;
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
  onselectionchange={parsedHandler({
    schema: selectionRangeEventSchema,
    handler(event) {
      selection = event;
      onselectionchange?.(event);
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
