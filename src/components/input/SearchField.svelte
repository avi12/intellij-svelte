<!--
@component
The IDE's search field.

@example
<SearchField bind:value={query} placeholder="Search todos" />
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { SearchFieldProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { valueEventSchema } from "#src/protocol/names/widget-events.js";

  let { value = $bindable(""), oninput, onsubmit, ...rest }: SearchFieldProps = $props();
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
  tag={Tag.SEARCH_FIELD}
  {value}
  {...rest}
/>
